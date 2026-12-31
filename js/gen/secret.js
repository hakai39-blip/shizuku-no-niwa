// ひみつの道: 決まりは教えない。線を引くと「どの決まりが守れたか」だけが花で分かる。
// 最初の盤は決まり1つだけで、まっすぐ引けば咲くくらい小さい。盤が進むと決まりが1つずつ増える（board.m = その盤で使う決まりの数）。
import { clamp, timer } from '../rng.js';
export const SYM = ['', '赤い花', '石', '星'];
const turns = (w, P) => { const o = []; for (let i = 1; i + 1 < P.length; i++) { const a = P[i] - P[i - 1], b = P[i + 1] - P[i]; if (a !== b) { const ax = Math.abs(a) === 1 ? a : 0, ay = ax ? 0 : Math.sign(a), bx = Math.abs(b) === 1 ? b : 0, by = bx ? 0 : Math.sign(b); o.push({ i, r: ax * by - ay * bx }); } } return o; };
const near = (w, a, b) => (Math.abs(a - b) === w) || (Math.abs(a - b) === 1 && Math.floor(a / w) === Math.floor(b / w)), edge = (w, h, c) => c % w === 0 || c % w === w - 1 || c < w || c >= w * (h - 1);
// [種類, まとまり, 難度, 判定, 説明]
const R = {
  startOn: ['start', 0, (b, P, r) => b.g[P[0]] === r.a, r => `${SYM[r.a]}から始める`], endOn: ['end', 0, (b, P, r) => b.g[P.at(-1)] === r.a, r => `${SYM[r.a]}で終わる`],
  all: ['s', 0, (b, P, r) => b.g.every((v, i) => v !== r.a || P.includes(i)), r => `${SYM[r.a]}をすべて通る`], none: ['s', 0, (b, P, r) => !P.some(c => b.g[c] === r.a), r => `${SYM[r.a]}を通らない`],
  startEdge: ['start', 1, (b, P) => edge(b.w, b.h, P[0]) && edge(b.w, b.h, P.at(-1)), () => 'はしのマスから始めて、はしのマスで終わる'], startRow: ['end', 2, (b, P) => Math.floor(P[0] / b.w) === Math.floor(P.at(-1) / b.w), () => '始まりと終わりが同じ横の列'], loop: ['end', 2, (b, P) => P.length > 3 && near(b.w, P[0], P.at(-1)), () => '始まりのとなりに帰ってくる'],
  turnAt: ['t', 1, (b, P, r) => { const T = new Set(turns(b.w, P).map(t => P[t.i])); return P.some(c => b.g[c] === r.a) && P.every(c => b.g[c] !== r.a || T.has(c)); }, r => `通る${SYM[r.a]}の上では、必ず曲がる（1つ以上通る）`],
  straight: ['t', 1, (b, P, r) => { const T = new Set(turns(b.w, P).map(t => P[t.i])); return P.slice(1, -1).some(c => b.g[c] === r.a) && P.every((c, i) => b.g[c] !== r.a || (i && i < P.length - 1 && !T.has(c))); }, r => `通る${SYM[r.a]}の上は、まっすぐ抜ける（1つ以上通る）`],
  onlyRight: ['d', 1, (b, P) => { const T = turns(b.w, P); return T.length > 1 && T.every(t => t.r > 0); }, () => '右にだけ曲がる（2回以上）'], zig: ['d', 1, (b, P) => { const T = turns(b.w, P); return T.length > 2 && T.every((t, i) => !i || t.r !== T[i - 1].r); }, () => '右と左に、かわるがわる曲がる（3回以上）'],
  turnsN: ['d', 1, (b, P, r) => turns(b.w, P).length === r.v, r => `ちょうど${r.v}回曲がる`], turnsSym: ['d', 3, (b, P, r) => turns(b.w, P).length === b.g.filter(v => v === r.a).length, r => `曲がる回数が、盤にある${SYM[r.a]}の数と同じ`],
  even: ['l', 1, (b, P) => P.length % 2 === 0 && P.length > 3, () => '通るマスの数が偶数（4マス以上）'], half: ['l', 2, (b, P) => P.length * 2 === b.w * b.h, () => '盤のちょうど半分のマスを通る'], maxRun: ['l', 2, (b, P) => { const T = turns(b.w, P).map(t => t.i), c = [0, ...T, P.length - 1]; return P.length > 5 && c.every((v, i) => !i || v - c[i - 1] <= 2); }, () => 'まっすぐ進むのは2マスまで（全体は6マス以上）'],
  same: ['c', 2, (b, P, r) => { const n = k => P.filter(c => b.g[c] === k).length; return n(r.a) > 0 && n(r.a) === n(r.b); }, r => `${SYM[r.a]}と${SYM[r.b]}を同じ数だけ通る（1つ以上）`], order: ['c', 2, (b, P, r) => { const A = P.flatMap((c, i) => b.g[c] === r.a ? [i] : []), B = P.flatMap((c, i) => b.g[c] === r.b ? [i] : []); return A.length && B.length && Math.max(...A) < Math.min(...B); }, r => `${SYM[r.a]}を通り終えてから、${SYM[r.b]}を通る`], alt: ['c', 3, (b, P, r) => { const s = P.map(c => b.g[c]).filter(v => v === r.a || v === r.b); return s.length > 2 && s.every((v, i) => !i || v !== s[i - 1]); }, r => `${SYM[r.a]}と${SYM[r.b]}を、かわるがわる通る（合わせて3つ以上）`],
  rows: ['a', 1, (b, P) => new Set(P.map(c => Math.floor(c / b.w))).size === b.h && new Set(P.map(c => c % b.w)).size === b.w, () => 'すべての行と列を1回は通る'], apart: ['a', 3, (b, P) => P.length > 5 && P.every((c, i) => P.every((e, j) => j <= i + 1 || !near(b.w, c, e))), () => '自分の通った道のとなりを通らない（6マス以上）'],
};
export const test = (r, b, P) => !!R[r.k][2](b, P, r), text = r => R[r.k][3](r);
export const valid = (b, P) => P.length > 1 && new Set(P).size === P.length && P.every((c, i) => !i || near(b.w, c, P[i - 1]));
function walk(b, rng) { const n = b.w * b.h, want = 3 + rng.int(n - 4), P = [rng.int(n)], u = new Set(P); while (P.length < want) { const c = P.at(-1), o = [c - b.w, c + b.w, c - 1, c + 1].filter(x => x >= 0 && x < n && near(b.w, c, x) && !u.has(x)); if (!o.length) break; const x = rng.pick(o); P.push(x); u.add(x); } return P; }
const PLAN = [[], [1, 1, 1], [1, 1, 2, 2, 2], [1, 1, 2, 2, 3, 3], [1, 2, 2, 3, 3, 4, 4]];
export const active = (p, b) => p.rules.slice(0, b.m || p.rules.length);
function board(w, h, rng, most) { const b = { w, h, g: new Array(w * h).fill(0) }, pos = rng.shuffle([...b.g.keys()]); for (const s of rng.shuffle([1, 2, 3])) for (let q = 1 + rng.int(most); q > 0 && pos.length > 1; q--) b.g[pos.pop()] = s; return b; }
// でたらめに引いた線のうち、全部の決まりを守れる割合と、「1つだけ守れない」が起きる決まりを調べる
function probe(b, rules, rng, T) { let hit = 0, sol = null; const need = new Set(); for (let i = 0; i < T; i++) { const P = walk(b, rng), ok = rules.map(r => test(r, b, P)), bad = ok.filter(v => !v).length; if (!bad) { hit++; if (!sol || P.length > sol.length) sol = P; } else if (bad === 1) need.add(ok.indexOf(false)); } return { rate: hit / T, sol, need }; }
const LINE = ['startOn', 'endOn', 'all', 'straight', 'order', 'same']; // 1列の盤で、まっすぐ引けば咲く決まり
function first(rule, rng) { // はじめの盤: 左から右へ引くだけで咲くものを優先
  for (const w of [3, 4]) for (let t = 0; t < 30; t++) { const b = board(w, 1, rng, 1), P = [...Array(w).keys()]; if (test(rule, b, P) && (['all', 'straight', 'same'].includes(rule.k) || !test(rule, b, P.slice().reverse())) && b.g.includes(rule.a)) return { ...b, sol: P }; }
  for (const [w, h] of [[3, 2], [3, 3], [4, 3], [4, 4]]) for (let t = 0; t < 12; t++) { const b = board(w, h, rng, 1), q = probe(b, [rule], rng, 400); if (q.sol && q.rate >= 0.1 && q.rate < 0.75) return { ...b, sol: q.sol }; }
  return null;
}
export function generate(d, rng, opt = {}) {
  const late = timer(), cnt = opt.odd ? 4 : d < 3 ? 1 : d < 11 ? 2 : d < 26 ? 3 : 4, lim = d < 6 ? 1 : d < 14 ? 2 : 3, keys = Object.keys(R).filter(k => R[k][1] <= lim);
  for (let att = 0; att < 600; att++) {
    const ease = att > 80 || late(2500), rules = [], used = new Set(), n = ease ? Math.min(cnt, 2) : cnt;
    for (const k of rng.shuffle(keys.slice())) { if (rules.length === n) break; const [a, b] = rng.shuffle([1, 2, 3]), g = R[k][0] === 's' ? 's' + a : R[k][0]; if (used.has(g) || (R[k][0] === 't' && used.has('s' + a)) || (R[k][0] === 's' && k === 'none' && rules.some(r => r.a === a || r.b === a)) || rules.some(r => r.k === 'none' && (r.a === a || r.a === b))) continue; used.add(g); rules.push({ k, a, b, v: 2 + rng.int(4) }); }
    if (rules.length < n || (d >= 6 && !rules.some(r => R[r.k][1] >= Math.min(2, lim)))) continue; rules.sort((x, y) => LINE.includes(y.k) - LINE.includes(x.k) || R[x.k][1] - R[y.k][1]); if (!LINE.includes(rules[0].k) && !(d >= 14 && rng() < 0.3)) continue; // やさしい決まりから順に登場
    const f = first(rules[0], rng); if (!f) continue; const boards = [{ ...f, m: 1 }], seen = new Set(rules.length === 1 ? [0] : []), plan = opt.mini ? [1, 1] : PLAN[n]; let fail = 0;
    while (boards.length < plan.length && fail < 26) {
      const k = boards.length, m = plan[k], fresh = m !== plan[k - 1], end = m === n && !fresh, w = !end ? (k < 3 && fail < 8 ? 3 : 4) : d < 8 ? 4 : d < 24 ? 4 + (k === plan.length - 1) : 5, b = board(w, w, rng, d < 6 || !end ? 2 : 3), q = probe(b, rules.slice(0, m), rng, end ? 1800 : 900);
      if (!q.sol || q.rate > (fresh ? 0.45 : clamp(0.24 - k * 0.02 - d * 0.004, 0.03, 0.24)) || (fresh && q.rate < 0.008) || (fresh && !q.need.has(m - 1))) { fail++; continue; } q.need.forEach(i => seen.add(i)); boards.push({ ...b, sol: q.sol, m });
    }
    if (boards.length < plan.length || seen.size < rules.length) continue; return { rules, boards };
  }
  throw new Error('secret');
}
