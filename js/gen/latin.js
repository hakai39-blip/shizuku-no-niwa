// 石づみ: 各行・各列に1〜nを1つずつ。手がかりの種類と追加条件が変わる。
import { allPerms } from './weigh.js';
import { timer } from '../rng.js';
export const KINDS = {
  lt: { name: '大小', text: '「<」「>」は、となりの石との大小を表します。' },
  view: { name: '見える塔', text: '外側の数字は、そこから見える石の数。高い石は、後ろの低い石をかくします。' },
  dot: { name: 'つながり玉', text: '●でつながった2つは差がちょうど1。●のないとなりどうしは、差が1ではありません。' },
};
export const DIAG = { name: 'ななめも', text: '2本の長い対角線にも、同じ数は入りません。' };
export const sizeFor = d => d < 7 ? 4 : d < 21 ? 5 : 6;
export function pickRules(d, rng) {
  const n = sizeFor(d), k = d < 3 ? ['lt'] : d < 10 ? [rng.pick(['lt', 'view'])] : d < 17 ? [rng.pick(['view', 'dot'])] : rng.pick([['view', 'lt'], ['dot'], ['view']]);
  return { kinds: k, diag: n !== 6 && d >= 5 && rng() < 0.4 };
}
const seen = a => { let m = 0, c = 0; for (const v of a) if (v > m) { m = v; c++; } return c; };
const lineCells = (n, l) => Array.from({ length: n }, (_, i) => l < n ? l * n + i : l < 2 * n ? i * n + l - n : l === 2 * n ? i * n + i : i * n + n - 1 - i);
export { lineCells };
// p.lt[line] = [[pos, -1|1]...], p.view[line] = [前から|0, 後ろから|0], p.dots = Set文字列
const okLine = (p, l, r) => {
  if (l >= 2 * p.n) return true;
  for (const [i, s] of p.lt[l] || []) if ((r[i] < r[i + 1] ? -1 : 1) !== s) return false;
  const v = p.view[l]; if (v) { if (v[0] && seen(r) !== v[0]) return false; if (v[1] && seen(r.slice().reverse()) !== v[1]) return false; }
  if (p.dots) for (let i = 0; i + 1 < p.n; i++) if ((Math.abs(r[i] - r[i + 1]) === 1) !== p.dots[l].includes(i)) return false;
  return true;
};
const memo = new Map();
const lineOpts = (p, l) => { const k = [p.n, l >= 2 * p.n, JSON.stringify(p.lt[l] || 0), p.view[l] || 0, p.dots?.[l]?.join('.') ?? 'n'].join('|'); if (!memo.has(k)) { if (memo.size > 3000) memo.clear(); memo.set(k, allPerms(p.n).filter(r => okLine(p, l, r))); } return memo.get(k); };
export function solve(p, probe = true, fixed = null) {
  const n = p.n, L = p.rules.diag ? 2 * n + 2 : 2 * n, cells = [], opts = []; let effort = 0;
  for (let l = 0; l < L; l++) { cells.push(lineCells(n, l)); opts.push(lineOpts(p, l)); }
  const cand = new Array(n * n).fill((1 << n) - 1); const g = fixed || p.given; g.forEach((v, i) => { if (v) cand[i] = 1 << (v - 1); });
  const run = (cand, opts) => { for (let go = true; go;) { go = false; for (let l = 0; l < L; l++) { const c = cells[l], m = new Array(n).fill(0); const o = opts[l].filter(r => { for (let i = 0; i < n; i++) if (!(cand[c[i]] >> (r[i] - 1) & 1)) return false; for (let i = 0; i < n; i++) m[i] |= 1 << (r[i] - 1); return true; }); if (!o.length) return false; opts[l] = o; for (let i = 0; i < n; i++) if (m[i] !== cand[c[i]]) { cand[c[i]] = m[i]; go = true; effort++; } } } return true; };
  if (!run(cand, opts)) return null; const one = m => !(m & (m - 1));
  while (probe && !cand.every(one)) {
    let hit = false;
    for (let i = 0; i < n * n && !hit; i++) if (!one(cand[i])) for (let v = 0; v < n; v++) if (cand[i] >> v & 1) { const c2 = cand.slice(); c2[i] = 1 << v; if (!run(c2, opts.slice())) { cand[i] &= ~(1 << v); effort += 12; hit = true; break; } }
    if (!hit) break; if (!run(cand, opts)) return null;
  }
  return cand.every(one) ? { effort, sol: cand.map(m => 32 - Math.clz32(m)) } : null;
}
function square(n, diag, rng) {
  const a = new Array(n * n).fill(0); let cnt = 0;
  const go = i => { if (i === n * n) return true; if (++cnt > 20000) return false; const x = i % n, y = Math.floor(i / n); for (const v of rng.shuffle(Array.from({ length: n }, (_, k) => k + 1))) { let ok = true; for (let k = 0; k < n && ok; k++) if (a[y * n + k] === v || a[k * n + x] === v || (diag && ((x === y && a[k * n + k] === v) || (x + y === n - 1 && a[k * n + n - 1 - k] === v)))) ok = false; if (!ok) continue; a[i] = v; if (go(i + 1)) return true; a[i] = 0; } return false; };
  return go(0) ? a : null;
}
export function generate(d, rng, opt = {}) {
  const rules = opt.rules || pickRules(d, rng), n = sizeFor(d), late = timer(); let best = null;
  for (let t = 0; t < (n === 6 ? 2 : 4) && !(best && late(500)); t++) {
    const sol = square(n, rules.diag, rng); if (!sol) continue;
    const p = { n, sol, rules, given: sol.slice(), lt: {}, view: {}, dots: null }, items = [];
    for (let l = 0; l < 2 * n; l++) { const r = lineCells(n, l).map(i => sol[i]);
      if (rules.kinds.includes('lt')) { p.lt[l] = []; for (let i = 0; i + 1 < n; i++) if (rng() < 0.6) { const e = [i, r[i] < r[i + 1] ? -1 : 1]; p.lt[l].push(e); items.push(['lt', l, e]); } }
      if (rules.kinds.includes('view')) { p.view[l] = [seen(r), seen(r.slice().reverse())]; items.push(['view', l, 0], ['view', l, 1]); }
      if (rules.kinds.includes('dot')) (p.dots ||= [])[l] = r.flatMap((v, i) => i + 1 < n && Math.abs(v - r[i + 1]) === 1 ? [i] : []); }
    const probe = d >= 9; // 仮定を使う問題は高難度だけ
    for (const i of rng.shuffle([...Array(n * n).keys()])) { p.given[i] = 0; if (!solve(p, probe)) p.given[i] = sol[i]; }
    const cut = d < 3 ? 0.3 : Math.min(1, 0.4 + d * 0.03);
    for (const [k, l, e] of rng.shuffle(items)) { if (rng() > cut || late(1500)) continue; if (k === 'lt') { const o = p.lt[l]; p.lt[l] = o.filter(x => x !== e); if (!solve(p, probe)) p.lt[l] = o; } else { const o = p.view[l]; p.view[l] = o.map((v, i) => i === e ? 0 : v); if (!solve(p, probe)) p.view[l] = o; } }
    p.score = solve(p, probe).effort; if (!best || (d % 3 ? p.score > best.score : p.score < best.score)) best = p;
  }
  return best || generate(Math.max(0, d - 2), rng, { rules });
}
