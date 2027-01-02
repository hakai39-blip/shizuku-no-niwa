// 立て札の森: 言葉のタイルを押して「○○は△△」を作る・こわす。「ぽたはわたし」も言葉でできているので、入れかえられる。
// 面は tools/make-koto.mjs で探索し、解くのに欠かせない決まりの数で採点した koto-levels.js から選ぶ。
export const KIND = ['ぽた', '生垣', '岩', '池', '花'], PROP = ['わたし', 'ゴール', 'とまる', '押せる', 'しずむ', 'あぶない'];
// 面 {m:[行の文字列], s:答えの手順}。 # 石垣 / bhrpf 物 / BHRPF 物の名前 / = は / 1-6 性質
const CH = 'bhrpfBHRPF=123456', IS = 10, W = 7;
export const Y = 1, G = 2, S = 4, P = 8, K = 16, X = 32;
export const typeOf = v => v >> W, cellOf = v => v & 127;
const cache = new WeakMap();
export function parse(L) {
  let p = cache.get(L); if (p) return p; const w = L.m[0].length, h = L.m.length, wall = new Uint8Array(w * h), e = [];
  L.m.forEach((r, y) => [...r].forEach((c, x) => { const i = y * w + x; if (c === '#') wall[i] = 1; else if (c !== '.') e.push(CH.indexOf(c) << W | i); })); p = { w, h, wall, e }; cache.set(L, p); return p;
}
export const start = L => ({ e: parse(L).e.slice() });
// いま効いている決まり。[名前の種類, 性質なら0-5 / 物なら10+種類, 使っているマス3つ]
export function rulesOf(L, s) {
  const { w, h } = parse(L), g = new Int8Array(w * h).fill(-1), o = []; for (const v of s.e) if (v >= 0 && v >> W > 4) g[v & 127] = v >> W;
  for (let c = 0; c < g.length; c++) if (g[c] === IS) for (const [a, b, ok] of [[c - 1, c + 1, c % w > 0 && c % w < w - 1], [c - w, c + w, c >= w && c < w * (h - 1)]]) if (ok && g[a] > 4 && g[a] < IS && g[b] > 4 && g[b] !== IS) o.push([g[a] - 5, g[b] > IS ? g[b] - 11 : g[b] + 5, a, c, b]);
  return o;
}
const flags = R => { const f = [0, 0, 0, 0, 0]; for (const r of R) if (r[1] < 10) f[r[0]] |= 1 << r[1]; return f; };
export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const HEAD = new Int16Array(128), NEXT = new Int16Array(256);
// 1手。動けなければ null。win / dead、消えた物は -1
export function move(L, s0, d) {
  const { w, h, wall } = parse(L), e = s0.e.slice(), F = s0.f || flags(rulesOf(L, s0)), n = e.length, dx = DX[d], dy = DY[d];
  const next = c => { const x = c % w + dx, y = (c / w | 0) + dy; return x < 0 || y < 0 || x >= w || y >= h || wall[y * w + x] ? -1 : y * w + x; };
  HEAD.fill(-1); for (let i = 0; i < n; i++) if (e[i] >= 0) { const c = e[i] & 127; NEXT[i] = HEAD[c]; HEAD[c] = i; } let word = false; // マスごとの連結リスト
  const take = i => { const c = e[i] & 127; if (HEAD[c] === i) HEAD[c] = NEXT[i]; else { let j = HEAD[c]; while (NEXT[j] !== i) j = NEXT[j]; NEXT[j] = NEXT[i]; } }, drop = (i, t) => { e[i] = e[i] & ~127 | t; NEXT[i] = HEAD[t]; HEAD[t] = i; };
  const clear = c => { // cを空けられるか。空けられるなら押す
    let go = false; for (let i = HEAD[c]; i >= 0; i = NEXT[i]) { const t = e[i] >> W; if (t > 4 || F[t] & P) go = true; else if (F[t] & S) return false; }
    if (!go) return true; const t = next(c); if (t < 0 || !clear(t)) return false; for (let i = HEAD[c]; i >= 0;) { const z = NEXT[i], k = e[i] >> W; if (k > 4 || F[k] & P) { if (k > 4) word = true; take(i); drop(i, t); } i = z; } return true;
  };
  const you = []; for (let i = 0; i < n; i++) if (e[i] >= 0 && e[i] >> W < 5 && F[e[i] >> W] & Y) you.push([i, e[i] & 127]);
  if (you.length > 1) { const rank = c => c % w * dx + (c / w | 0) * dy; you.sort((a, b) => rank(b[1]) - rank(a[1])); }
  let any = false; for (const [i, c] of you) { if ((e[i] & 127) !== c) continue; const t = next(c); if (t < 0) continue; take(i); const ok = clear(t); drop(i, ok ? t : c); if (ok) any = true; }
  if (!any) return null;
  const s = { e }, R = !word && s0.R || rulesOf(L, s), N = !word && s0.R ? F : flags(R), to = [0, 1, 2, 3, 4], keep = [0, 0, 0, 0, 0]; for (const r of R) if (r[1] >= 10) { if (r[1] - 10 === r[0]) keep[r[0]] = 1; else if (to[r[0]] === r[0]) to[r[0]] = r[1] - 10; }
  for (let k = 0; k < 5; k++) if (keep[k]) to[k] = k;
  for (let i = 0; i < n; i++) if (e[i] >= 0 && e[i] >> W < 5) { const t = e[i] >> W; if (to[t] !== t) e[i] = to[t] << W | e[i] & 127; }
  const has = (i, f) => e[i] >= 0 && e[i] >> W < 5 && N[e[i] >> W] & f;
  let lost = false; for (let i = 0; i < n; i++) if (has(i, K)) for (let j = 0; j < n; j++) if (j !== i && e[j] >= 0 && (e[j] & 127) === (e[i] & 127)) { if (e[j] >> W > 4) lost = true; e[i] = e[j] = -1; break; }
  const bad = new Set(); for (let i = 0; i < n; i++) if (has(i, X)) bad.add(e[i] & 127); if (bad.size) for (let i = 0; i < n; i++) if (has(i, Y) && bad.has(e[i] & 127)) e[i] = -1;
  const goal = new Set(); for (let i = 0; i < n; i++) if (has(i, G)) goal.add(e[i] & 127); s.dead = true; s.win = false; for (let i = 0; i < n; i++) if (has(i, Y)) { s.dead = false; if (goal.has(e[i] & 127)) s.win = true; }
  if (lost) { s.R = rulesOf(L, s); s.f = flags(s.R); s.dead = !e.some(v => v >= 0 && v >> W < 5 && s.f[v >> W] & Y); } else { s.f = N; s.R = R; } return s;
}
export const key = s => { const a = s.e.filter(v => v >= 0).sort((x, y) => x - y); return String.fromCharCode(...a); };
// ban(状態) が真の状態には入らない（採点用）
export function solve(L, from, limit = 60000, ban = null) {
  const q = [from], up = [-1], dir = [-1], id = s => String.fromCharCode(...s.e), seen = new Set([id(from)]);
  for (let i = 0; i < q.length && q.length < limit; i++) for (let d = 0; d < 4; d++) {
    const s = move(L, q[i], d); if (!s || s.dead) continue; const k = id(s); if (seen.has(k)) continue; seen.add(k); if (ban && ban(s)) continue;
    if (s.win) { const path = [d]; for (let j = i; j > 0; j = up[j]) path.push(dir[j]); return { path: path.reverse(), states: seen.size }; } q.push(s); up.push(i); dir.push(d);
  }
  return { path: null, states: seen.size, over: q.length >= limit };
}
export async function generate(d, rng, opt = {}) {
  const { LEVELS } = await import('./koto-levels.js'), pack = (L, id) => ({ m: L.m, s: L.s, id, v: 2 }); if (opt.id != null) return pack(LEVELS[opt.id], opt.id);
  const c = Math.min(LEVELS.length - 1, d / 36 * LEVELS.length), done = new Set(opt.skip || []), all = LEVELS.map(pack), left = all.filter(L => !done.has(L.id)), src = left.length ? left : all;
  src.sort((a, b) => Math.abs(a.id - c) - Math.abs(b.id - c)); return rng.pick(src.slice(0, 4));
}
