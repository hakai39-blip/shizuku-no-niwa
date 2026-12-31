// 石の重さ: 1〜nの重さを当てる。高難度では「1つだけ誤った札」がまざる。
import { clamp, timer } from '../rng.js';
export const sizeFor = d => d < 3 ? 4 : d < 12 ? 5 : d < 24 ? 6 : 7;
export const pickRules = (d, rng) => ({ lie: d >= 8 && rng() < clamp(0.35 + d * 0.02, 0, 0.8) });
const perms = new Map();
export function allPerms(n) { if (!perms.has(n)) { const o = [], a = [], u = []; const go = i => { if (i === n) { o.push(a.slice()); return; } for (let v = 1; v <= n; v++) if (!u[v]) { u[v] = 1; a[i] = v; go(i + 1); u[v] = 0; } }; go(0); perms.set(n, o); } return perms.get(n); }
export function holds(c, r) {
  const A = r[c.a], B = r[c.b], C = r[c.c], D = r[c.d];
  switch (c.k) { case 'lt': return A < B; case 'sum': return A + B === c.v; case 'diff': return Math.abs(A - B) === c.v; case 'eq': return A + B === C; case 'gt': return A + B > C + D; case 'even': return A % 2 === 0; case 'odd': return A % 2 === 1; case 'mid': return (A < B && B < C) || (C < B && B < A); case 'dbl': return A === B * 2; }
}
const make = (n, r, kinds, rng, want) => {
  for (let t = 0; t < 80; t++) {
    const [a, b, c, d] = rng.shuffle([...Array(n).keys()]), k = rng.pick(kinds), o = { k, a };
    if (!['even', 'odd'].includes(k)) o.b = b; if (['eq', 'gt', 'mid'].includes(k)) o.c = c; if (k === 'gt') o.d = d;
    if (k === 'sum') o.v = want ? r[a] + r[b] : r[a] + r[b] + rng.pick([-2, -1, 1, 2]); if (k === 'diff') o.v = want ? Math.abs(r[a] - r[b]) : 1 + rng.int(n - 1);
    if (o.v != null && (o.v < 1 || (k === 'sum' && (o.v < 3 || o.v > 2 * n - 1)))) continue; if (holds(o, r) === want) return o;
  }
};
export const answers = p => allPerms(p.n).filter(r => p.clues.filter(c => !holds(c, r)).length === (p.rules.lie ? 1 : 0));
export function generate(d, rng, opt = {}) {
  const rules = opt.rules || pickRules(d, rng), n = sizeFor(d), P = allPerms(n);
  const kinds = d < 2 ? ['lt', 'sum', 'even', 'odd'] : d < 8 ? ['lt', 'sum', 'diff', 'eq', 'odd', 'mid'] : ['lt', 'diff', 'eq', 'gt', 'mid', 'gt', 'dbl', 'even', ...(d < 18 ? ['sum'] : [])];
  let best = null;
  const late = timer();
  for (let t = 0; t < 6 && !(best && late(600)); t++) {
    const sol = rng.pick(P), cl = [], need = rules.lie ? 1 : 0; let live = P.map(() => 0);
    const add = c => { cl.push(c); live = live.map((v, i) => v + !holds(c, P[i])); };
    if (rules.lie) add(make(n, sol, kinds, rng, false) || { k: 'lt', a: sol.indexOf(n), b: sol.indexOf(1) });
    for (let k = 0; k < 40 && live.filter(v => v === need).length > 1; k++) { const c = make(n, sol, kinds, rng, true); if (c && !cl.some(x => JSON.stringify(x) === JSON.stringify(c))) add(c); }
    if (live.filter(v => v === need).length !== 1) continue;
    for (const c of rng.shuffle(cl.slice())) { if (rules.lie && !holds(c, sol)) continue; const r = live.map((v, i) => v - !holds(c, P[i])); if (r.filter(v => v === need).length === 1) { live = r; cl.splice(cl.indexOf(c), 1); } }
    if (cl.length > 9) continue; const p = { n, sol, rules, clues: rng.shuffle(cl) }, easy = cl.filter(c => ['sum', 'dbl'].includes(c.k)).length;
    p.score = -easy * 2 + cl.length; if (!best || (d % 4 >= 2 ? p.score > best.score : p.score < best.score)) best = p;
  }
  return best || generate(Math.max(0, d - 2), rng, { rules });
}
