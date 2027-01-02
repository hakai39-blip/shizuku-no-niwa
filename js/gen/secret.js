// ひみつの道: 決まりは教えない。線を引くと「どの決まりが守れたか」だけが花で分かる。
// 決まり（花）は最初の盤から全部そろっている。最初の盤は短い線で咲き、最後の盤は全部の決まりを見ぬかないと咲かない。
import { clamp, timer } from '../rng.js';
export const SYM = ['', '赤い花', '石', '星'];
const turns = (w, P) => { const o = []; for (let i = 1; i + 1 < P.length; i++) { const a = P[i] - P[i - 1], b = P[i + 1] - P[i]; if (a !== b) { const ax = Math.abs(a) === 1 ? a : 0, ay = ax ? 0 : Math.sign(a), bx = Math.abs(b) === 1 ? b : 0, by = bx ? 0 : Math.sign(b); o.push({ i, r: ax * by - ay * bx }); } } return o; };
const near = (w, a, b) => (Math.abs(a - b) === w) || (Math.abs(a - b) === 1 && Math.floor(a / w) === Math.floor(b / w)), edge = (w, h, c) => c % w === 0 || c % w === w - 1 || c < w || c >= w * (h - 1);
// [まとまり, 難度, 判定(盤, 道, 決まり, 曲がり角), 説明]。説明に書いていない条件（「1つ以上通る」など）は、判定にも入れない
const cnt = (b, P, k) => P.filter(c => b.g[c] === k).length, corner = (b, c) => (c % b.w === 0 || c % b.w === b.w - 1) && (c < b.w || c >= b.w * (b.h - 1));
const R = {
  startOn: ['start', 0, (b, P, r) => b.g[P[0]] === r.a, r => `${SYM[r.a]}から始める`], endOn: ['end', 0, (b, P, r) => b.g[P.at(-1)] === r.a, r => `${SYM[r.a]}で終わる`],
  all: ['s', 0, (b, P, r) => cnt(b, P, r.a) === b.g.filter(v => v === r.a).length, r => `${SYM[r.a]}をすべて通る`], none: ['s', 0, (b, P, r) => !cnt(b, P, r.a), r => `${SYM[r.a]}を通らない`],
  startCorner: ['start', 1, (b, P) => corner(b, P[0]), () => '角のマスから始める'], endCorner: ['end', 1, (b, P) => corner(b, P.at(-1)), () => '角のマスで終わる'],
  startRow: ['end', 2, (b, P) => Math.floor(P[0] / b.w) === Math.floor(P.at(-1) / b.w), () => '始まりと終わりが同じ横の列'], loop: ['end', 2, (b, P) => near(b.w, P[0], P.at(-1)), () => '始まりのとなりのマスで終わる'],
  turnAt: ['t', 1, (b, P, r, T) => P.every((c, i) => b.g[c] !== r.a || T.some(t => t.i === i)), r => `${SYM[r.a]}の上では、必ず曲がる`], straight: ['t', 1, (b, P, r, T) => T.every(t => b.g[P[t.i]] !== r.a), r => `${SYM[r.a]}の上では、曲がらない`],
  onlyRight: ['d', 1, (b, P, r, T) => T.every(t => t.r > 0), () => '左へは曲がらない'], onlyLeft: ['d', 1, (b, P, r, T) => T.every(t => t.r < 0), () => '右へは曲がらない'], zig: ['d', 2, (b, P, r, T) => T.every((t, i) => !i || t.r !== T[i - 1].r), () => '同じ向きに続けて曲がらない'],
  turnsN: ['d', 1, (b, P, r, T) => T.length === r.v, r => `ちょうど${r.v}回曲がる`], turnsSym: ['d', 3, (b, P, r, T) => T.length === b.g.filter(v => v === r.a).length, r => `曲がる回数が、盤にある${SYM[r.a]}の数と同じ`],
  even: ['l', 1, (b, P) => P.length % 2 === 0, () => '通るマスの数が偶数'], odd: ['l', 1, (b, P) => P.length % 2 === 1, () => '通るマスの数が奇数'], half: ['l', 2, (b, P) => P.length * 2 === b.w * b.h, () => '盤のちょうど半分のマスを通る'],
  maxRun: ['l', 2, (b, P, r, T) => { const c = [0, ...T.map(t => t.i), P.length - 1]; return c.every((v, i) => !i || v - c[i - 1] <= 2); }, () => 'まっすぐ続けて進むのは2マスまで'],
  same: ['c', 2, (b, P, r) => cnt(b, P, r.a) === cnt(b, P, r.b), r => `${SYM[r.a]}と${SYM[r.b]}を同じ数だけ通る`], order: ['c', 2, (b, P, r) => { let seen = false; for (const c of P) { if (b.g[c] === r.b) seen = true; else if (b.g[c] === r.a && seen) return false; } return true; }, r => `${SYM[r.b]}を通ったあとは、${SYM[r.a]}を通らない`],
  allRows: ['a', 1, (b, P) => new Set(P.map(c => Math.floor(c / b.w))).size === b.h, () => 'すべての横の列を通る'], allCols: ['a', 1, (b, P) => new Set(P.map(c => c % b.w)).size === b.w, () => 'すべてのたての列を通る'],
  apart: ['a', 3, (b, P) => P.every((c, i) => P.every((e, j) => j <= i + 1 || !near(b.w, c, e))), () => '自分の通った道のとなりを通らない'],
  // 前の版の遊びかけにだけ残る決まり（新しい問題には出ない）
  startEdge: ['', 99, (b, P) => edge(b.w, b.h, P[0]) && edge(b.w, b.h, P.at(-1)), () => 'はしのマスから始めて、はしのマスで終わる'], rows: ['', 99, (b, P) => new Set(P.map(c => Math.floor(c / b.w))).size === b.h && new Set(P.map(c => c % b.w)).size === b.w, () => 'すべての行と列を通る'],
  alt: ['', 99, (b, P, r) => { const s = P.map(c => b.g[c]).filter(v => v === r.a || v === r.b); return s.every((v, i) => !i || v !== s[i - 1]); }, r => `${SYM[r.a]}と${SYM[r.b]}を、かわるがわる通る`],
};
export const test = (r, b, P, T = turns(b.w, P)) => R[r.k][2](b, P, r, T), text = r => R[r.k][3](r);
export const valid = (b, P) => P.length > 1 && new Set(P).size === P.length && P.every((c, i) => !i || near(b.w, c, P[i - 1]));
export const active = (p, b) => p.rules.slice(0, b.m || p.rules.length); // b.m は前の版の遊びかけ用
// その大きさの盤に引ける線を全部ならべる（4×4で約2.8万本）
const memo = {};
export function paths(w, h) {
  if (memo[w + 'x' + h]) return memo[w + 'x' + h]; const out = [], P = [], u = new Uint8Array(w * h);
  const go = c => { P.push(c); u[c] = 1; if (P.length > 1) { const q = P.slice(); out.push([q, turns(w, q)]); } for (const x of [c - w, c + w, c - 1, c + 1]) if (x >= 0 && x < w * h && !u[x] && near(w, c, x)) go(x); u[c] = 0; P.pop(); };
  for (let c = 0; c < w * h; c++) go(c); return memo[w + 'x' + h] = out;
}
// 決まりを1つずつ当てはめて、2つ以上守れない線を早めに外していく。盤の絵に関係ない決まりの表は、大きさごとに1回だけ作る
const info = {}, fixed = {}, PICT = { startOn: 0, endOn: 0, all: 0, none: 0, turnAt: 0, straight: 0, turnsSym: 1, same: 1, order: 2, alt: 2 };
const bits = x => { let n = 0; for (; x; x &= x - 1) n++; return n; };
function keep(r, b) { // 線の番号 → 守れるか
  const L = paths(b.w, b.h), z = b.w + 'x' + b.h;
  if (!(r.k in PICT)) { const t = fixed[z + r.k + (r.k === 'turnsN' ? r.v : '')] ||= Uint8Array.from(L, ([P, T]) => +test(r, b, P, T)); return i => t[i] === 1; }
  if (PICT[r.k] === 2) return i => test(r, b, L[i][0], L[i][1]);
  const { m, t, s, e } = info[z] ||= { m: Int32Array.from(L, ([P]) => P.reduce((a, c) => a | 1 << c, 0)), t: Int32Array.from(L, ([P, T]) => T.reduce((a, t) => a | 1 << P[t.i], 0)), s: Int32Array.from(L, ([P]) => 1 << P[0]), e: Int32Array.from(L, ([P]) => 1 << P.at(-1)) };
  const M = k => b.g.reduce((a, v, i) => v === k ? a | 1 << i : a, 0), A = M(r.a), B = M(r.b), nA = bits(A);
  return { startOn: i => (s[i] & A) !== 0, endOn: i => (e[i] & A) !== 0, all: i => (m[i] & A) === A, none: i => (m[i] & A) === 0, turnAt: i => (m[i] & A & ~t[i]) === 0, straight: i => (t[i] & A) === 0, turnsSym: i => bits(t[i]) === nA, same: i => bits(m[i] & A) === bits(m[i] & B) }[r.k];
}
// 全部の線のうち、all = 全部守れる割合、only[i] = i番だけ守れない割合
export function survey(b, rules) {
  const L = paths(b.w, b.h), N = L.length, at = new Int8Array(N).fill(-1), ix = new Int32Array(N), only = rules.map(() => 0), sols = []; let n = N; for (let j = 0; j < N; j++) ix[j] = j;
  for (const i of rules.map((_, i) => i).sort((x, y) => (PICT[rules[x].k] || 0) - (PICT[rules[y].k] || 0))) { const f = keep(rules[i], b); let o = 0; for (let j = 0; j < n; j++) { const q = ix[j]; if (f(q)) ix[o++] = q; else if (at[q] < 0) { at[q] = i; ix[o++] = q; } } n = o; }
  for (let j = 0; j < n; j++) if (at[ix[j]] < 0) sols.push(L[ix[j]]); else only[at[ix[j]]]++;
  return { all: sols.length / N, only: only.map(v => v / N), sols };
}
function board(w, h, rng, lo, hi) { const b = { w, h, g: new Array(w * h).fill(0) }, pos = rng.shuffle([...b.g.keys()]); for (const s of [1, 2, 3]) for (let q = lo + rng.int(hi - lo + 1); q > 0 && pos.length > 1; q--) b.g[pos.pop()] = s; return b; }
// はじめの盤: 曲がるのが1回までの短い線で、全部の花が咲く小さな盤
function first(rules, rng) {
  for (let t = 0; t < 40; t++) { const [w, h] = t < 15 ? [3, 2] : [3, 3], b = board(w, h, rng, t < 15 ? 0 : 1, 1), q = survey(b, rules), e = q.sols.filter(([, T]) => T.length < (rules.length > 2 ? 3 : 2)); if (e.length && q.all >= 0.06 && q.all < 0.7) return { ...b, sol: e.sort((x, y) => x[1].length - y[1].length || y[0].length - x[0].length)[0][0] }; }
  return null;
}
// 最後の盤: どの決まりも、それだけを知らないと外れる線のほうがずっと多い
export const KEEN = 3;
export const keen = (q, n) => q.sols.length >= [0, 20, 20, 6, 3][n] && q.only.every(v => v >= q.all * KEEN) && q.all <= [0, 0.15, 0.04, 0.012, 0.006][n];
export function generate(d, rng, opt = {}) {
  const late = timer(), want = opt.odd ? 4 : d < 3 ? 1 : d < 11 ? 2 : d < 26 ? 3 : 4, lim = d < 6 ? 1 : d < 14 ? 2 : 3, keys = Object.keys(R).filter(k => R[k][1] <= lim);
  for (let att = 0; ; att++) {
    const n = Math.max(1, want - (late(3500) + late(5000) + late(6500))), rules = [], used = new Set();
    for (const k of rng.shuffle(keys.slice())) { if (rules.length === n) break; const [a, b] = rng.shuffle([1, 2, 3]), g = R[k][0] === 's' ? 's' + a : R[k][0]; if (used.has(g)) continue; used.add(g); rules.push({ k, a, b, v: 1 + rng.int(3) }); }
    if (n > 1 && d >= 6 && !rules.some(r => R[r.k][1] >= Math.min(2, lim))) continue;
    const f = first(rules, rng); if (!f) continue;
    let last = null; for (let t = 0; t < 6 && !last; t++) { const b = board(4, 4, rng, 1, d < 14 ? 2 : 3), q = survey(b, rules); if (keen(q, n)) last = { ...b, sol: q.sols[0][0], all: q.all }; } if (!last) continue;
    const mid = opt.mini ? 0 : [0, 1, 2, 3, 3][n], boards = [f], top = [0, 0.3, 0.16, 0.09, 0.06][n], seen = new Set(); // 中の盤: しだいにきびしく。どの決まりも一度は「それだけ外れる」が起きる
    for (let k = 0, fail = 0; k < mid && fail < 14;) { const w = k < mid - 1 ? 3 : 4, b = board(w, k ? w : 3, rng, 1, 2), q = survey(b, rules); if (!q.sols.length || q.all > top * 0.75 ** k || (k === mid - 1 && q.only.some((v, i) => v < 0.004 && !seen.has(i)))) { fail++; continue; } q.only.forEach((v, i) => { if (v >= 0.004) seen.add(i); }); boards.push({ ...b, sol: rng.pick(q.sols)[0] }); k++; }
    if (boards.length < mid + 1) continue; const { all, ...z } = last; return { rules, boards: [...boards, z] };
  }
}
