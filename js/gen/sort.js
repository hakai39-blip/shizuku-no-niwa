// いろ砂: 同じ色の砂を1つのびんに集める。生成時にソルバーで解けることを確認。
import { clamp, timer } from '../rng.js';
export function params(d) {
  return { colors: clamp(3 + Math.floor(d / 2), 3, 12), cap: d >= 24 ? 5 : 4, empty: 2, hidden: d < 12 ? 0 : clamp((d - 10) * 0.05, 0, 0.75) };
}
export const topRun = t => { let k = 0; for (let i = t.length - 1; i >= 0 && t[i] === t[t.length - 1]; i--) k++; return k; };
export const canPour = (ts, a, b, cap) => a !== b && ts[a].length > 0 && ts[b].length < cap && (!ts[b].length || ts[b][ts[b].length - 1] === ts[a][ts[a].length - 1]);
export function pour(ts, a, b, cap) {
  const k = Math.min(topRun(ts[a]), cap - ts[b].length);
  for (let i = 0; i < k; i++) ts[b].push(ts[a].pop());
  return k;
}
export const done = (t, cap) => t.length === cap && topRun(t) === cap;
export const isSolved = (ts, cap) => ts.every(t => !t.length || done(t, cap));
export const keyOf = ts => ts.map(t => String.fromCharCode(...t.map(c => c + 48))).sort().join('|');

// 解の手順 [[from,to],...] を返す。見つからなければ null
export function solve(start, cap, limit = 30000) {
  const ts = start.map(t => t.slice()), seen = new Set(), path = [];
  let nodes = 0;
  const go = () => {
    if (isSolved(ts, cap)) return true;
    if (++nodes > limit || path.length > 400) return false;
    const k = keyOf(ts); if (seen.has(k)) return false; seen.add(k);
    const mv = [];
    const e = ts.findIndex(t => !t.length);
    for (let a = 0; a < ts.length; a++) {
      const t = ts[a]; if (!t.length || done(t, cap)) continue;
      const run = topRun(t);
      for (let b = 0; b < ts.length; b++) {
        if (!canPour(ts, a, b, cap)) continue;
        if (!ts[b].length) { if (b !== e || run === t.length) continue; mv.push([a, b, run]); }
        else { if (cap - ts[b].length < run) continue; mv.push([a, b, 20 + ts[b].length * 2 + (run === t.length ? 10 : 0)]); }
      }
    }
    mv.sort((x, y) => y[2] - x[2]);
    for (const [a, b] of mv) {
      const n = pour(ts, a, b, cap); path.push([a, b]);
      if (go()) return true;
      path.pop(); for (let i = 0; i < n; i++) ts[a].push(ts[b].pop());
    }
    return false;
  };
  return go() ? path : null;
}

export function generate(d, rng) {
  const q = params(d); let best = null;
  const pool = [];
  const late = timer();
  for (let t = 0; t < 40 && pool.length < 4 && !(pool.length && late(600)); t++) {
    const all = rng.shuffle(Array.from({ length: q.colors * q.cap }, (_, i) => Math.floor(i / q.cap)));
    const tubes = Array.from({ length: q.colors }, (_, i) => all.slice(i * q.cap, i * q.cap + q.cap));
    if (tubes.some(x => done(x, q.cap))) continue;
    for (let i = 0; i < q.empty; i++) tubes.push([]);
    const s = solve(tubes, q.cap); if (!s) continue;
    pool.push({ cap: q.cap, tubes, colors: q.colors, moves: s.length });
  }
  pool.sort((a, b) => a.moves - b.moves);
  best = pool[d % 2 < 1 ? 0 : pool.length - 1];
  best.hidden = best.tubes.map(t => t.map((_, i) => i < t.length - 1 && rng() < q.hidden ? 1 : 0)); if (q.hidden && !best.hidden.flat().some(Boolean)) best.hidden[0][0] = 1; // 札で予告したので、最低1粒は隠す
  return best;
}
