// 月夜の抜け道: 手数が決まっている押し出しパズル。岩やかげは「ける」だけで、自分は進まない（それでも1手）。
import { timer } from '../rng.js';
export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
export function pickRules(d, rng, opt = {}) { const r = { foe: d >= 2, thorn: d >= 6 && rng() < 0.7, blink: false, lock: d >= 11 && rng() < 0.65 }; r.blink = d >= 17 && rng() < 0.55; return { ...r, ...opt.force }; }
// p: {w,h,wall,thorn,blinkA(偶数手めに出ている),blinkB,key,door,start,goal,rocks,foes,limit}  s: {me,rocks,foes,key,t,left}
export const start = p => ({ me: p.start, rocks: p.rocks.slice(), foes: p.foes.slice(), key: false, t: 0, left: p.limit });
export const spiky = (p, c, t) => p.thorn.includes(c) || (t & 1 ? p.blinkB : p.blinkA).includes(c);
export const step = (p, c, d) => { const x = c % p.w + DX[d], y = Math.floor(c / p.w) + DY[d]; return x < 0 || y < 0 || x >= p.w || y >= p.h ? -1 : y * p.w + x; };
// 1手。何も起きない向きなら null。act: move / kick / stuck（けったが動かない）、gone: きえたかげの番号
export function move(p, s, d) {
  const n = step(p, s.me, d); if (n < 0 || p.wall.includes(n) || (n === p.door && !s.key)) return null;
  const o = { me: s.me, rocks: s.rocks, foes: s.foes, key: s.key, t: s.t + 1, left: s.left, act: 'move', hurt: false }, q = step(p, n, d), ri = s.rocks.indexOf(n), fi = s.foes.indexOf(n);
  const shut = q < 0 || p.wall.includes(q) || (q === p.door && !s.key) || q === p.goal || s.rocks.includes(q) || s.foes.includes(q);
  if (ri >= 0) { o.act = shut ? 'stuck' : 'kick'; if (!shut) { o.rocks = s.rocks.slice(); o.rocks[ri] = q; } }
  else if (fi >= 0) { o.act = 'kick'; o.foes = s.foes.slice(); o.foes[fi] = shut ? -1 : q; }
  else { o.me = n; if (n === p.key) o.key = true; }
  if (o.foes.some(c => c >= 0 && spiky(p, c, o.t))) o.foes = o.foes.map(c => c >= 0 && spiky(p, c, o.t) ? -1 : c);
  o.hurt = spiky(p, o.me, o.t); o.left -= o.hurt ? 2 : 1; o.win = o.me === p.goal; if (o.left < 0) { o.left = 0; o.win = false; o.out = true; } return o;
}
const srt = a => a.filter(c => c >= 0).sort((x, y) => x - y);
const key = s => String.fromCharCode(s.me + 1, s.key ? 2 : 1, (s.t & 1) + 1, ...srt(s.rocks), 99, ...srt(s.foes));
// 手数（いばらは2手）が少ない順に調べる。max をこえたら打ち切り
export function search(p, from, max = 60, cap = 40000, all = false) {
  const lv = [[{ s: { ...from, left: 999 }, up: null, d: -1, c: 0 }]], best = new Map([[key(from), 0]]), nodes = []; let hit = null;
  for (let c = 0; c < lv.length && c <= max; c++) for (const n of lv[c] || []) {
    if (n.old || best.get(key(n.s)) < c) continue; nodes.push(n); if (n.s.win) { hit ||= n; if (!all) return { node: hit, nodes }; continue; } if (nodes.length > cap) return { node: null, nodes, over: true };
    for (let d = 0; d < 4; d++) { const s = move(p, n.s, d); if (!s) continue; const k = c + (s.hurt ? 2 : 1), id = key(s); if ((best.get(id) ?? 1e9) <= k) continue; best.set(id, k); (lv[k] ||= []).push({ s, up: n, d, c: k }); }
  }
  return { node: hit, nodes };
}
const pathOf = n => { const r = []; for (; n.up; n = n.up) r.unshift(n.d); return r; };
export const solve = (p, s) => { const r = search(p, s, s.left); return r.node ? pathOf(r.node) : null; };
function room(d, rng, R) {
  const w = d < 5 ? 5 : d < 20 ? 6 : 7, h = d < 5 ? 5 : d < 12 ? 6 : 7, N = w * h, c = rng.shuffle([...Array(N).keys()]), take = n => c.splice(0, n);
  const edge = y => c.splice(c.findIndex(i => Math.floor(i / w) === y), 1)[0], start = edge(h - 1), goal = edge(0);
  const p = { w, h, start, goal, wall: take(Math.round(N * (0.2 + rng() * 0.14))), rocks: take(Math.round(N * (0.1 + rng() * 0.12))), foes: R.foe ? take(1 + rng.int(d < 12 ? 2 : 4)) : [], thorn: R.thorn ? take(2 + rng.int(3)) : [], blinkA: [], blinkB: [], key: -1, door: -1, limit: 0, rules: R };
  if (R.blink) { p.blinkA = take(2 + rng.int(3)); p.blinkB = take(1 + rng.int(3)); }
  if (R.lock) { [p.key] = take(1); const n = [0, 1, 2, 3].map(k => step(p, goal, k)).filter(x => x >= 0 && c.includes(x)); if (!n.length) return null; p.door = rng.pick(n); for (const x of n) if (x !== p.door) p.wall.push(x); p.rocks = p.rocks.filter(x => ![0, 1, 2, 3].some(k => step(p, goal, k) === x)); p.foes = p.foes.filter(x => ![0, 1, 2, 3].some(k => step(p, goal, k) === x)); }
  return p;
}
const flat = p => { const seen = new Map([[p.start, 0]]), q = [p.start]; for (const c of q) for (let d = 0; d < 4; d++) { const n = step(p, c, d); if (n >= 0 && !p.wall.includes(n) && !seen.has(n)) { seen.set(n, seen.get(c) + 1); q.push(n); } } return seen.get(p.goal) ?? 99; }; // じゃまな物がないときの近道
export function generate(d, rng, opt = {}) {
  const R = opt.rules || pickRules(d, rng, opt), late = timer(), want = 7 + d * 0.42, slack = d < 6 ? 3 : d < 16 ? 2 : 1; let best = null;
  for (let t = 0; t < 60000 && !(best && late(best.score > 0 ? 700 : 1100)) && !late(1600); t++) {
    const p = room(d, rng, R); if (!p) continue; const near = flat(p); if (near > want + 3) continue;
    if (flat({ ...p, wall: [...p.wall, ...p.rocks, ...p.foes, p.door] }) <= want + 4) continue; // けらずに歩いて行けるものは使わない
    const r = search(p, start(p), Math.ceil(want + 5), 4500); if (!r.node || r.node.c < Math.max(6, want - 5)) continue;
    let kick = 0, hurt = 0, kill = 0; const used = new Set(); for (let n = r.node; n.up; n = n.up) { if (n.s.act !== 'move') { kick++; used.add(n.up.s.me * 4 + n.d); } if (n.s.hurt) hurt++; if (srt(n.s.foes).length < srt(n.up.s.foes).length) kill++; }
    if (kick < 2 || (R.lock && !r.node.s.key)) continue; const thin = (kick < 2 + d / 12 ? 6 : 0) + (R.foe && !kill && d >= 4 ? 6 : 0); // 物たりないものは、ほかに無いときだけ
    p.limit = r.node.c + slack; const score = -thin - Math.abs(r.node.c - want) * 1.2 + kick * 0.6 + used.size * 0.4 + kill * 0.5 + hurt * 0.5 + Math.min(6, r.node.c - near) * (0.3 + d * 0.02) + Math.log2(r.nodes.length) * 0.4; if (!best || score > best.score) best = { ...p, score, len: r.node.c };
  }
  if (!best) return generate(Math.max(0, d - 3), rng, { ...opt, rules: d > 3 ? R : { foe: false, thorn: false, blink: false, lock: false } });
  delete best.score; return best;
}
