// ほたるさがし: 数字の「意味」が条件で変わる推理。必ず運なしで解ける。
// すべての手がかりを「マスの重み付き合計が、許された値のどれか」に統一して解く。
import { clamp, timer } from '../rng.js';
export const CLUES = {
  basic: { name: 'まわり8マス', text: '数字は、まわり8マスにいるほたるの数。' },
  cross: { name: '十字', text: '数字は、上下左右の4マスだけを数えた数。ななめは数えません。' },
  far: { name: '遠目', text: '数字は、上下左右それぞれ2マス先までのほたるの数。' },
  heavy: { name: '重い土', text: '濃い色のマスのほたるは2匹ぶんとして数えます（まわり8マス）。' },
  liar: { name: 'ずれ数字', text: '数字は必ず1だけずれています。本当の数は、書かれた数より1多いか1少ないかです（まわり8マス）。' },
  parity: { name: '奇数・偶数', text: '数の代わりに「奇」か「偶」だけが分かります（まわり8マス、0は偶）。' },
  diff: { name: '差の数字', text: '数字は、まわり8マスの「濃いマスのほたる」と「薄いマスのほたる」の差です。' },
};
export const GLOBALS = {
  apart: { name: 'はなれて', text: 'ほたるは上下左右でとなり合いません。' },
  no3: { name: '3連なし', text: 'ほたるは、たてにもよこにも3匹つづけて並びません。' },
  quad: { name: 'どこでも1匹', text: 'どの2×2マスにも、ほたるが1匹以上います。' },
  rows: { name: '行そろい', text: 'どの行にも、同じ数のほたるがいます。' },
};
export const sizeFor = d => d < 5 ? 5 : d < 13 ? 6 : d < 26 ? 7 : 8;
// hush: 数を教えない「安全」マスが混ざる条件。付くときは必ず札で予告する
export function pickRules(d, rng) { const r = baseRules(d, rng); r.hush = d >= 10 && rng() < 0.4; return r; }
export const hasHush = p => p.clue.some((c, i) => !c && !p.sol[i]);
// 条件はやさしい順に登場する。「3連なし」は仮定を重ねないと進まないので、「難」のLv（25以上）だけ
export const NO3_FROM = 24;
function baseRules(d, rng) {
  if (d < 2) return { clue: ['basic'], global: null };
  if (d < 7) return rng() < 0.75 ? { clue: [rng.pick(['cross', 'far', 'heavy'])], global: null } : { clue: ['basic'], global: 'apart' };
  if (d < 14) return rng() < 0.65 ? { clue: [rng.pick(['heavy', 'diff', 'far', 'parity'])], global: null } : { clue: [rng.pick(['basic', 'cross'])], global: rng.pick(['apart', 'rows']) };
  if (d < NO3_FROM) return { clue: [rng.pick(['heavy', 'liar', 'diff', 'parity', 'far', 'cross'])], global: rng.pick(['apart', 'quad', 'rows']) };
  const c = rng.shuffle(['heavy', 'liar', 'diff', 'parity', 'far', 'cross']).slice(0, d < 28 ? 1 : 2);
  return { clue: c, global: rng.pick(['apart', 'no3', 'no3', 'quad', 'rows']) };
}
// 「仮にいるとすると矛盾する」と考えないと進めない場面の数の上限。これで難しさをLvにそろえる
export const deepFor = d => d < 4 ? 0 : Math.round((d - 2) * 0.32);
const dark = (n, i) => (i % n + Math.floor(i / n)) & 1;
export const isDark = dark;
export function sees(n, i, kind) { // その数字が数えるマス
  const x = i % n, y = Math.floor(i / n), o = [], add = (a, b) => { if (a >= 0 && b >= 0 && a < n && b < n) o.push(b * n + a); };
  if (kind === 'cross' || kind === 'far') { for (let k = 1; k <= (kind === 'far' ? 2 : 1); k++) { add(x + k, y); add(x - k, y); add(x, y + k); add(x, y - k); } }
  else for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (a || b) add(x + a, y + b);
  return o;
}
const weight = (n, i, kind) => kind === 'heavy' ? 1 + dark(n, i) : kind === 'diff' ? (dark(n, i) ? 1 : -1) : 1;
const OFF = 10, bit = v => 1 << (v + OFF);
export function clueValue(n, sol, i, kind, rng) {
  const s = sees(n, i, kind).reduce((a, c) => a + sol[c] * weight(n, c, kind), 0);
  if (kind === 'liar') return s === 0 ? 1 : s + (rng() < 0.5 ? 1 : -1);
  if (kind === 'parity') return s & 1;
  return Math.abs(s);
}
function clueCon(n, i, kind, v) {
  const cells = sees(n, i, kind), w = cells.map(c => weight(n, c, kind)); let ok = 0;
  if (kind === 'liar') ok = (v > 0 ? bit(v - 1) : 0) | bit(v + 1);
  else if (kind === 'parity') { for (let k = v; k <= 8; k += 2) ok |= bit(k); }
  else if (kind === 'diff') ok = bit(v) | bit(-v);
  else ok = bit(v);
  return { cells, w, ok, src: i };
}
function globalCons(n, g, sol, total) {
  const o = [{ cells: [...Array(n * n).keys()], sum: total, src: 'total' }], at = (x, y) => y * n + x;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (g === 'apart') { if (x + 1 < n) o.push({ cells: [at(x, y), at(x + 1, y)], w: [1, 1], ok: bit(0) | bit(1), src: 'g' }); if (y + 1 < n) o.push({ cells: [at(x, y), at(x, y + 1)], w: [1, 1], ok: bit(0) | bit(1), src: 'g' }); }
    if (g === 'no3') { const ok = bit(0) | bit(1) | bit(2); if (x + 2 < n) o.push({ cells: [0, 1, 2].map(k => at(x + k, y)), w: [1, 1, 1], ok, src: 'g' }); if (y + 2 < n) o.push({ cells: [0, 1, 2].map(k => at(x, y + k)), w: [1, 1, 1], ok, src: 'g' }); }
    if (g === 'quad' && x + 1 < n && y + 1 < n) o.push({ cells: [at(x, y), at(x + 1, y), at(x, y + 1), at(x + 1, y + 1)], w: [1, 1, 1, 1], ok: bit(1) | bit(2) | bit(3) | bit(4), src: 'g' });
  }
  if (g === 'rows') for (let y = 0; y < n; y++) o.push({ cells: Array.from({ length: n }, (_, x) => at(x, y)), sum: total / n, src: 'g' });
  return o;
}
// 1つの手がかりから確定するマス。矛盾なら null
function step(c, val) {
  const un = [], out = []; 
  if (c.sum != null) {
    let s = c.sum; for (const i of c.cells) if (val[i] < 0) un.push(i); else s -= val[i];
    if (s < 0 || s > un.length) return null;
    if (un.length && (s === 0 || s === un.length)) for (const i of un) out.push([i, s ? 1 : 0]);
    return out;
  }
  let base = 0; c.cells.forEach((i, k) => { if (val[i] < 0) un.push(k); else base += val[i] * c.w[k]; });
  const reach = skip => { let r = bit(base); for (const k of un) if (k !== skip) r |= c.w[k] > 0 ? r << c.w[k] : r >>> -c.w[k]; return r; };
  if (!(reach(-1) & c.ok)) return null;
  for (const k of un) { const r = reach(k), z = r & c.ok, o = (c.w[k] > 0 ? r << c.w[k] : r >>> -c.w[k]) & c.ok; if (!z) out.push([c.cells[k], 1]); else if (!o) out.push([c.cells[k], 0]); }
  return out;
}
function settle(cons, val, from = null) { // 手がかり1つずつの推理を、進まなくなるまで。from を渡すと、そのマスに関わる手がかりから始める
  const by = cons.by ||= cons.reduce((m, c) => { for (const i of c.cells) (m[i] ||= []).push(c); return m; }, []);
  const q = from == null ? cons.slice() : by[from].slice(), inq = new Set(q);
  while (q.length) { const c = q.pop(); inq.delete(c); const r = step(c, val); if (!r) return false; for (const [i, v] of r) if (val[i] < 0) { val[i] = v; for (const x of by[i]) if (!inq.has(x)) { inq.add(x); q.push(x); } } }
  return true;
}
export const consFor = (p, open) => [...globalCons(p.n, p.rules.global, null, p.total), ...open.flatMap(i => p.clue[i] ? [clueCon(p.n, i, p.clue[i][0], p.clue[i][1])] : [])];
// 今分かっていることから次に決まるマス {cell, v, src, deep}
export function deduce(p, open) {
  const cons = consFor(p, open), val = new Int8Array(p.n * p.n).fill(-1); for (const i of open) val[i] = 0;
  const first = []; let known = val.slice();
  for (let go = true; go;) { go = false; for (const c of cons) { const r = step(c, known); if (!r) return null; for (const [i, v] of r) if (known[i] < 0) { known[i] = v; go = true; first.push({ cell: i, v, src: c.src, deep: false }); } } }
  const safe = first.find(f => f.v === 0); if (safe) return { ...safe, chain: first };
  // 「仮にこうだとすると矛盾する」を積み重ねる（simulate と同じ深さまで）
  for (let hit = true; hit;) {
    hit = false;
    for (let i = 0; i < known.length && !hit; i++) if (known[i] < 0) for (const v of [1, 0]) {
      const t = known.slice(); t[i] = v; if (settle(cons, t, i)) continue;
      if (v) return { cell: i, v: 0, src: null, deep: true, chain: first };
      known[i] = 1; if (!settle(cons, known)) return null; hit = true; break;
    }
    for (let j = 0; j < known.length; j++) if (known[j] === 0 && !open.includes(j)) return { cell: j, v: 0, src: null, deep: true, chain: first };
  }
  return null;
}
// 人の解き方で最後まで開けるか。詰まったら初期公開マスを足す
export function simulate(p, rng, maxGiven, maxDeep = Infinity) {
  const N = p.n * p.n, val = new Int8Array(N).fill(-1), given = p.given.slice(), open = new Set(given), G = globalCons(p.n, p.rules.global, null, p.total); let score = 0, deep = 0; for (const i of given) val[i] = 0;
  const cl = new Map(); const cons = () => { for (const i of open) if (p.clue[i] && !cl.has(i)) cl.set(i, clueCon(p.n, i, ...p.clue[i])); return [...G, ...cl.values()]; };
  for (;;) {
    if (!settle(cons(), val)) return null; let grew = false;
    for (let i = 0; i < N; i++) if (val[i] === 0 && !open.has(i)) { open.add(i); grew = true; }
    if (open.size === N - p.total) return { score, given, deep };
    if (grew) { score += 1; continue; }
    let hit = false; const cs = cons();
    if (deep < maxDeep) for (let i = 0; i < N && !hit; i++) if (val[i] < 0) for (const v of [1, 0]) { const t = val.slice(); t[i] = v; if (!settle(cs, t, i)) { val[i] = 1 - v; hit = true; score += 3; deep++; break; } }
    if (hit) continue;
    if (!rng || given.length >= maxGiven) return null;
    const c = []; for (let i = 0; i < N; i++) if (!p.sol[i] && !open.has(i) && p.clue[i]) c.push(i); // はじめから開いているマスは、必ず数字つき
    if (!c.length) return null;
    const g = rng.pick(c); given.push(g); open.add(g); val[g] = 0;
  }
}
function plant(n, g, rng) {
  const N = n * n, s = new Array(N).fill(0), at = (x, y) => x >= 0 && y >= 0 && x < n && y < n ? s[y * n + x] : 0;
  if (g === 'rows') { const k = n < 7 ? 2 : rng() < 0.5 ? 2 : 3; for (let y = 0; y < n; y++) rng.shuffle([...Array(n).keys()]).slice(0, k).forEach(x => { s[y * n + x] = 1; }); return s; }
  const want = Math.round(N * (g === 'apart' ? 0.22 : 0.24 + rng() * 0.07)); let c = 0;
  for (const i of rng.shuffle([...Array(N).keys()])) {
    if (c >= want) break; const x = i % n, y = Math.floor(i / n);
    if (g === 'apart' && (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1))) continue;
    if (g === 'no3' && [[1, 0], [0, 1]].some(([a, b]) => (at(x - a, y - b) && at(x - 2 * a, y - 2 * b)) || (at(x + a, y + b) && at(x + 2 * a, y + 2 * b)) || (at(x - a, y - b) && at(x + a, y + b)))) continue;
    s[i] = 1; c++;
  }
  if (g === 'quad') for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) if (!at(x, y) && !at(x + 1, y) && !at(x, y + 1) && !at(x + 1, y + 1)) s[(y + rng.int(2)) * n + x + rng.int(2)] = 1;
  return s;
}
export function generate(d, rng, opt = {}) {
  const rules = opt.rules || pickRules(d, rng), n = sizeFor(d), N = n * n, pool = [], most = deepFor(d), want = n < 7 ? 8 : 5, blank = rules.hush ? clamp(0.08 + (d - 8) * 0.008, 0.1, 0.28) : 0, maxGiven = Math.round(n * (rules.clue.includes('parity') ? 2.4 : 1.3) + (d < 14 || rules.global === 'no3' ? 2 : 0));
  const late = timer();
  for (let t = 0; t < 200 && (pool.length < want || (!pool.some(p => p.deep >= most * 0.6) && !late(500))) && !late(pool.length ? 700 : 2000); t++) {
    const sol = plant(n, rules.global, rng), total = sol.reduce((a, b) => a + b, 0);
    const clue = sol.map((v, i) => { if (v || rng() < blank) return null; const k = rng.pick(rules.clue); return [k, clueValue(n, sol, i, k, rng)]; });
    const p = { n, sol, clue, rules, total, given: [] }; if (rules.hush && !hasHush(p)) continue; const free = [...Array(N).keys()].filter(i => !sol[i] && clue[i]);
    free.sort((a, b) => sees(n, a, 'basic').reduce((s, c) => s + sol[c], 0) - sees(n, b, 'basic').reduce((s, c) => s + sol[c], 0)); p.given = [free[0]];
    const r = simulate(p, rng, maxGiven + (pool.length ? 0 : t >> 3), most); if (r) { p.given = r.given; p.score = r.score - r.given.length; p.deep = r.deep; pool.push(p); }
  }
  if (!pool.length) return generate(Math.max(0, d - 5), rng, { rules });
  pool.sort((a, b) => b.deep - a.deep || a.given.length - b.given.length); return pool[0]; // 上限にいちばん近い問題
}
