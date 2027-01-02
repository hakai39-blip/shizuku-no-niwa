// 立て札の森の面づくり:  node tools/make-koto.mjs <種> <秒> <出力.json> [親にする結果.json ...]
// でたらめな面を少しずつ変えながら、「その決まりを作る・こわす以外に解き方がない」ものが多い面を探す
import fs from 'node:fs'; import { makeRng } from '../js/rng.js'; import * as K from '../js/gen/koto.js';
const [, , seed, sec, out, ...olds] = process.argv, old = olds.flatMap(f => JSON.parse(fs.readFileSync(f))), rng = makeRng(+seed * 7919 + 13), end = Date.now() + sec * 1000, res = [], NOUN = { b: 'B', h: 'H', r: 'R', p: 'P', f: 'F' };
const L = g => ({ m: g.map(r => r.join('')) }), id = r => r[0] * 100 + r[1];
function random() {
  const w = 6 + rng.int(3), h = 6 + rng.int(3), g = Array.from({ length: h }, () => Array(w).fill('.')), put = ch => { for (let t = 0; t < 60; t++) { const x = rng.int(w), y = rng.int(h); if (g[y][x] === '.') { g[y][x] = ch; return true; } } };
  const word = a => { for (let t = 0; t < 60; t++) { const v = rng() < 0.35, x = rng.int(v ? w : w - 2), y = rng.int(v ? h - 2 : h), c = [0, 1, 2].map(i => v ? [y + i, x] : [y, x + i]); if (c.every(([b, a]) => g[b][a] === '.')) { c.forEach(([b, q], i) => { g[b][q] = a[i]; }); return true; } } };
  const ks = rng.shuffle(['h', 'r', 'p']), bar = ks[0], v = rng() < 0.5, at = 2 + rng.int((v ? w : h) - 3);
  for (let i = 0; i < (v ? h : w); i++) { const [y, x] = v ? [i, at] : [at, i]; g[y][x] = rng() < 0.25 ? '#' : bar; }
  word('B=1'); word([NOUN[bar], '=', rng.pick(['3', '3', '3', '6', '5'])]); if (rng() < 0.6) word([rng.pick(['F', 'F', NOUN[ks[1]]]), '=', '2']); else { put('2'); put('='); put('F'); }
  for (let i = 1 + rng.int(3); i--;) put(rng.pick(['=', '4', '5', '1', '2', NOUN[ks[1]], NOUN[bar], 'F', 'B'])); put('b'); put('f'); for (let i = rng.int(4); i--;) put(rng.pick([ks[1], '#', bar])); return g;
}
function mutate(g0) {
  if (rng() < 0.12) { // 空いた列や行を詰める・足す
    const h = g0.length, w = g0[0].length, grow = rng() < 0.3; if (rng() < 0.5) { const y = rng.int(h); if (grow && h < 8) return [...g0.slice(0, y), Array(w).fill('.'), ...g0.slice(y)].map(r => r.slice()); if (h > 5 && g0[y].every(c => c === '.')) return g0.filter((_, i) => i !== y).map(r => r.slice()); }
    else { const x = rng.int(w); if (grow && w < 8) return g0.map(r => [...r.slice(0, x), '.', ...r.slice(x)]); if (w > 5 && g0.every(r => r[x] === '.')) return g0.map(r => r.filter((_, i) => i !== x)); }
  }
  const g = g0.map(r => r.slice()), h = g.length, w = g[0].length, all = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) all.push([y, x]); const full = () => all.filter(([y, x]) => g[y][x] !== '.'), free = () => all.filter(([y, x]) => g[y][x] === '.');
  for (let n = 1 + rng.int(3); n--;) { const r = rng(), a = rng.pick(full()), b = rng.pick(free()); if (!a || !b) break; const ch = g[a[0]][a[1]];
    if (r < 0.45) { g[b[0]][b[1]] = ch; g[a[0]][a[1]] = '.'; } else if (r < 0.6) g[b[0]][b[1]] = rng.pick([...'####hhrrppf=HRPFB123456']); else if (r < 0.75) g[a[0]][a[1]] = '.'; else if (r < 0.85) { const c = rng.pick(full()); g[a[0]][a[1]] = g[c[0]][c[1]]; g[c[0]][c[1]] = ch; } else g[a[0]][a[1]] = rng.pick(/[1-6]/.test(ch) ? [...'123456'] : /[A-Z]/.test(ch) ? [...'BHRPF'] : ch === '#' ? ['.', 'h', 'r'] : /[hrpf]/.test(ch) ? [...'hrpf#'] : [ch]); }
  return g;
}
const ok = g => { const s = g.flat(), n = s.filter(c => /[A-Z=1-6]/.test(c)).length; return s.filter(c => c === 'b').length === 1 && n <= 13 && s.filter(c => c !== '.').length <= s.length * 0.62 && s.filter(c => c === '#').length <= s.length * 0.3; };
function rate(g, cap, floor = -99) {
  const l = L(g), s0 = K.start(l), R0 = new Set(K.rulesOf(l, s0).map(id)); if (!R0.has(0)) return null; const r = K.solve(l, s0, cap); if (!r.path || r.path.length < 7) return null;
  let s = s0; const made = new Set(), broke = new Set(); let push = 0; for (const d of r.path) { const n = K.move(l, s, d), now = new Set(n.R.map(id)); for (const k of now) if (!R0.has(k)) made.add(k); for (const k of R0) if (!now.has(k)) broke.add(k); if (n.e.some((v, i) => v !== s.e[i] && s.e[i] >> 7 > 4)) push++; s = n; }
  const text = g.flat().filter(c => /[A-Z=1-6]/.test(c)).length, self = s.f.some(f => (f & 3) === 3), all = [...made, ...[...broke].map(k => -k - 1)];
  const val = need => { const swap = need.some(k => k > 0 && k % 100 === 0), lose = need.includes(-1), turn = need.some(k => k > 0 && k % 100 >= 10), kinds = new Set(need.map(k => k < 0 ? 'x' + (-k - 1) % 100 : k % 100 >= 10 ? 't' : k % 100)).size;
    return { need, len: r.path.length, s: r.path.map(d => 'URDL'[d]).join(''), score: need.length * 9 + kinds * 3 + swap * 7 + lose * 6 + turn * 8 + self * 5 + Math.min(r.path.length, 45) * 0.3 + Math.min(push, 14) * 0.5 + Math.log2(r.states) * 0.8 - text * 0.5 - g.flat().filter(c => c === '.').length * 0.15 - !need.length * 20, tricks: { swap, lose, turn, self } }; };
  // 全部が欠かせなかったとしても届かない面は、くわしく調べない
  let need = all.slice(); const lim = Math.min(cap * 1.5, r.states * 3 + 3000); for (const k of all) { if (val(need).score < floor) return null; const q = k < 0 ? -k - 1 : k, ban = k < 0 ? z => !z.R.some(x => id(x) === q) : z => z.R.some(x => id(x) === q); if (K.solve(l, s0, lim, ban).path) need = need.filter(x => x !== k); }
  return val(need);
}
const save = (g, q) => { if (q.need.length) res.push({ m: L(g).m, ...q }); };
function tidy(g, q) { // なくても解き方が変わらない物は片付ける
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) if (g[y][x] !== '.') { const m = g.map(r => r.slice()); m[y][x] = '.'; if (!ok(m)) continue; const z = rate(m, 12000, q.score - 1.5); if (z && z.need.length >= q.need.length && z.score >= q.score - 1.5) { g = m; q = z; } } return [g, q];
}
while (Date.now() < end) {
  let g, q = null; if (old.length && rng() < 0.75) { g = [0, 1, 2].map(() => rng.pick(old)).sort((a, b) => b.score - a.score)[0].m.map(r => [...r]); q = rate(g, 12000); }
  for (let t = 0; t < 400 && !q && Date.now() < end; t++) { if (t % 8 === 0) g = random(); const m = ok(g) && rate(g, 3000); if (m) q = m; else g = mutate(g); } if (!q) continue;
  const stop = Date.now() + 12000; let idle = 0, sig = q.need.slice().sort().join();
  while (Date.now() < Math.min(stop, end) && idle < 2500) { let m = mutate(g); if (rng() < 0.3) m = mutate(m); if (!ok(m)) continue; const z = rate(m, 12000, q.score); if (!z || z.score < q.score) { idle++; continue; } if (z.score > q.score) idle = 0; const k = z.need.slice().sort().join(); if (k !== sig) { save(...tidy(g, q)); sig = k; } g = m; q = z; }
  save(...tidy(g, q));
}
fs.writeFileSync(out, JSON.stringify(res)); console.log(seed, res.length, '欠かせない決まり', [1, 2, 3, 4, 5, 6, 7].map(u => res.filter(r => r.need.length === u).length).join('/'), '入れかえ', res.filter(r => r.tricks.swap).length, '変身', res.filter(r => r.tricks.turn).length);
