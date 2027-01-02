// ふたつの月: 1回の操作で、別々の世界のぽたが、それぞれの向きの決まりで同時に動く。全員が同時に家へ着けば完成。
import { clamp } from '../rng.js';
export const MAPS = { same: [0, 1, 2, 3], lr: [0, 3, 2, 1], ud: [2, 1, 0, 3], turn: [1, 2, 3, 0], back: [2, 3, 0, 1] };
export function pickRules(d, rng, opt = {}) {
  if (opt.mini) return { three: false, door: false, pit: false, ice: false, maps: ['same', 'lr'], ...opt.force };
  const three = !!opt.odd || (d >= 22 && rng() < 0.5), pool = d < 8 ? ['lr'] : d < 16 || (three && d < 30) ? ['lr', 'ud', 'back'] : ['lr', 'ud', 'back', 'turn'], a = rng.shuffle(pool.slice()), e = three ? d - 14 : d; // 3つの世界は、しかけの少ないものから
  return { three, door: e >= 6 && rng() < 0.75, pit: e >= 11 && rng() < 0.6, ice: e >= 17 && rng() < 0.5, maps: ['same', a[0], ...(three ? [a.find((m, i) => i) || 'ud'] : [])] };
}
// 制限の手数 = 最短 + ゆとり。Lvが上がるとゆとりが減る（最短ぴったりにはしない）
export const limitFor = (len, d, K) => len + Math.max(2, Math.round(len * ((K === 3 ? 0.6 : 0.5) - Math.min(d, 40) * 0.0095)));
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
export function move(p, pos, d) { // {pos, dead} か、だれも動けなければ null
  const press = p.worlds.map((W, k) => W.btn.includes(pos[k])); let dead = false, any = false;
  const n = pos.map((c, k) => { const W = p.worlds[k], q = MAPS[W.map][d], shut = !press[(k + p.worlds.length - 1) % p.worlds.length]; let cur = c; for (let g = 0; g < 9; g++) { const x = cur % p.w + DX[q], y = Math.floor(cur / p.w) + DY[q], t = y * p.w + x; if (x < 0 || y < 0 || x >= p.w || y >= p.h || W.wall.includes(t) || (shut && W.door.includes(t))) break; cur = t; if (W.pit.includes(cur)) { dead = true; break; } if (!W.ice.includes(cur)) break; } if (cur !== c) any = true; return cur; });
  return any ? { pos: n, dead } : null;
}
export const won = (p, pos) => pos.every((c, k) => c === p.worlds[k].goal);
export function explore(p, from, stop) { // 幅優先。stop(pos) が真なら手順、なければ全状態
  const N = p.w * p.h, enc = a => a.reduce((s, c) => s * N + c, 0), seen = new Map([[enc(from), 0]]), q = [[from, -1, -1, 0]];
  for (let i = 0; i < q.length; i++) { if (stop?.(q[i][0])) { const r = []; for (let j = i; j > 0; j = q[j][1]) r.unshift(q[j][2]); return r; } for (let d = 0; d < 4; d++) { const m = move(p, q[i][0], d); if (!m || m.dead) continue; const k = enc(m.pos); if (seen.has(k)) continue; seen.set(k, 1); q.push([m.pos, i, d, q[i][3] + 1]); } }
  return stop ? null : q;
}
export const solve = (p, pos) => explore(p, pos, a => won(p, a));
export function generate(d, rng, opt = {}) {
  const R = opt.rules || pickRules(d, rng, opt), K = R.maps.length, w = opt.mini ? 4 : K === 3 ? 5 : clamp(4 + Math.floor(d / 9), 4, 7), h = opt.mini ? 4 : K === 3 ? 4 : clamp(5 + Math.floor(d / 14), 5, 7), N = w * h, want = opt.mini ? 5 : K === 3 ? Math.round(6 + d * 0.25) : Math.round(4 + d * 0.55); let best = null;
  for (let t = 0; t < (K === 3 ? 14 : 40); t++) {
    const worlds = R.maps.map((map, k) => { const c = rng.shuffle([...Array(N).keys()]), take = n => c.splice(0, n), D = R.door; return { map, wall: take(Math.round(N * (0.15 + rng() * 0.13))), pit: R.pit ? take(1 + rng.int(2)) : [], ice: R.ice ? take(Math.round(N * 0.16)) : [], btn: D && k < K - (K === 2 ? 1 : 0) ? take(2) : [], door: D && k > 0 ? take(3) : [], start: take(1)[0], goal: 0 }; });
    const p = { w, h, worlds, rules: R }, all = explore(p, worlds.map(W => W.start)); if (all.length < 8) continue;
    const deep = all.at(-1)[3], aim = Math.min(deep, want), c = all.filter(s => s[3] === aim && s[0].every((x, k) => x !== worlds[k].start && !worlds[k].btn.includes(x) && !worlds[k].ice.includes(x) && !worlds[k].door.includes(x))); if (!c.length) continue; const g = rng.pick(c)[0]; worlds.forEach((W, k) => { W.goal = g[k]; });
    const s = solve(p, worlds.map(W => W.start)), diff = Math.abs(s.length - want) - Math.log2(all.length) * 0.4; if (!best || diff < best.diff) best = { ...p, diff, len: s.length };
  }
  if (best) best.limit = limitFor(best.len, d, K);
  return best || generate(Math.max(0, d - 3), rng, { ...opt, rules: R });
}
