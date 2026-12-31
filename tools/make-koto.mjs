// 立て札の森の盤面づくり:  node tools/make-koto.mjs <種> <秒> <出力.json>
import fs from 'node:fs'; import { makeRng } from '../js/rng.js'; import * as K from '../js/gen/koto.js';
const [, , seed, sec, out] = process.argv, rng = makeRng(+seed), end = Date.now() + sec * 1000, res = [];
function random() {
  const w = 5 + rng.int(3), h = 5 + rng.int(4), N = w * h, used = new Set(), L = { w, h, me: 0, obj: [], tag: [], sign: [] };
  const free = () => { for (;;) { const c = rng.int(N); if (!used.has(c)) { used.add(c); return c; } } };
  const kinds = rng.shuffle(['h', 'r', 'p']).slice(0, 2 + rng.int(2)), wall = kinds[0];
  // しきり
  const vert = rng() < 0.5, at = 1 + rng.int((vert ? w : h) - 2), room = rng() < 0.35; let fc;
  if (room) { const cx = rng() < 0.5 ? 0 : w - 1, cy = rng() < 0.5 ? 0 : h - 1; fc = cy * w + cx; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const m = Math.max(Math.abs(x - cx), Math.abs(y - cy)); if (m === 1) { used.add(y * w + x); L.obj.push([wall, y * w + x]); } } used.add(fc); }
  else { for (let k = 0; k < (vert ? h : w); k++) { const c = vert ? k * w + at : at * w + k; used.add(c); L.obj.push([wall, c]); } for (;;) { fc = rng.int(N); const v = vert ? fc % w : Math.floor(fc / w); if (!used.has(fc) && v > at) break; } used.add(fc); }
  L.obj.push(['f', fc]);
  const side = c => room ? true : (vert ? c % w : Math.floor(c / w)) < at; const mine = () => { for (let t = 0; t < 50; t++) { const c = rng.int(N); if (!used.has(c) && side(c)) { used.add(c); return c; } } return free(); };
  const props = ['S', 'G', ...rng.shuffle(['P', 'K', 'X', 'Y', 'S', 'G']).slice(0, 1 + rng.int(3))], tagged = new Set();
  for (const p of props) { let c; for (let t = 0; t < 40; t++) { c = rng.int(N); if (c % w && !used.has(c) && !used.has(c - 1)) break; c = -1; } if (c < 0) return null; used.add(c); L.sign.push([p, c]);
    const want = p === 'S' && !tagged.has(wall) ? wall : p === 'G' && !tagged.has('f') ? (rng() < 0.55 ? 'f' : null) : rng() < 0.45 ? rng.pick(kinds) : null; if (want) { L.tag.push([want, c - 1]); used.add(c - 1); tagged.add(want); } }
  if (used.size > N - 4) return null;
  if (!tagged.has('f')) { L.tag.push(['f', mine()]); }
  for (const k of kinds) if (rng() < 0.6 && L.tag.filter(t => t[0] === k).length < 2) { if (used.size > N - 3) return null; L.tag.push([k, mine()]); }
  for (let i = rng.int(4); i > 0 && used.size < N - 3; i--) L.obj.push([rng.pick(kinds), mine()]);
  L.me = mine(); return L;
}
function rate(L, lim) {
  const r = K.solve(L, K.start(L), lim); if (!r) return null; let s = K.start(L), R = JSON.stringify(K.rulesOf(L, s)), ch = 0, push = 0; const kinds = new Set();
  for (const d of r.path) { const n = K.move(L, s, d); if (JSON.stringify([n.obj, n.tag]) !== JSON.stringify([s.obj, s.tag])) push++; const q = JSON.stringify(K.rulesOf(L, n)); if (q !== R) { ch++; kinds.add(q); R = q; } s = n; }
  return { len: r.path.length, ch, u: kinds.size, push, st: r.states, score: kinds.size * 7 + push * 1.2 + r.path.length * 0.35 + Math.log2(r.states) * 1.5 };
}
const bad = L => { const R = K.rulesOf(L, K.start(L)); return (R.f || '').match(/[SKX]/) || L.obj.some(o => o[1] === L.me); };
while (Date.now() < end) {
  let L = random(); if (!L || bad(L)) continue; const lim = rng.pick([2500, 5000, 16000]); let q = rate(L, lim); if (!q || q.ch < 1 || q.len < 6) continue;
  for (const f of ['obj', 'tag', 'sign']) for (let i = L[f].length - 1; i >= 0; i--) { // なくても解き方が変わらない物は片付ける
    const T = { ...L, [f]: L[f].filter((_, j) => j !== i) }; if (bad(T)) continue; const z = rate(T, lim * 1.5); if (z && z.score >= q.score - 1.6 && z.u >= q.u) { L = T; q = z; } }
  if (q.ch < 1 || q.push / q.len < 0.12) continue; res.push({ ...L, score: +q.score.toFixed(1), len: q.len, u: q.u });
}
fs.writeFileSync(out, JSON.stringify(res)); console.log(seed, res.length, 'u', [1, 2, 3, 4, 5].map(u => res.filter(r => r.u === u).length).join('/'));
