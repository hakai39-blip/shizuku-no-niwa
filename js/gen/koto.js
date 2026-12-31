// 立て札の森: 名札を立て札の左に押しこむと「○○は△△」の決まりになる。盤面は事前に探索・採点した koto-levels.js から選ぶ。
export const KIND = { h: '生垣', r: '岩', p: '池', f: '花' };
export const PROP = { S: 'とまる', P: '押せる', K: 'しずむ', G: 'ゴール', X: 'あぶない', Y: 'わたし' };
// level: {w,h,me,obj:[[種,マス]],tag:[[種,マス]],sign:[[性質,マス]]}
export const start = L => ({ me: L.me, obj: L.obj.map(o => o.slice()), tag: L.tag.map(o => o.slice()) });
export const clone = s => ({ me: s.me, obj: s.obj.map(o => o.slice()), tag: s.tag.map(o => o.slice()) });
export function rulesOf(L, s) { const r = {}; for (const [p, c] of L.sign) if (c % L.w) for (const [k, t] of s.tag) if (t === c - 1) (r[k] ||= '', r[k] += p); return r; }
export const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
// 1手すすめる。動けなければ null、結果に win / dead がつく
export function move(L, s0, d) {
  const s = clone(s0), R = rulesOf(L, s), has = (k, p) => R[k]?.includes(p), [dx, dy] = DIR[d], sign = new Set(L.sign.map(x => x[1]));
  const next = c => { const x = c % L.w + dx, y = Math.floor(c / L.w) + dy; return x < 0 || y < 0 || x >= L.w || y >= L.h ? -1 : y * L.w + x; };
  const moving = new Set();
  const push = (c, list) => { // cに入れるか。押す物をlistへ
    if (c < 0 || sign.has(c)) return false; const here = [];
    for (const t of s.tag) if (t[1] === c) here.push(t);
    for (const o of s.obj) if (o[1] === c) { if (has(o[0], 'P')) here.push(o); else if (has(o[0], 'S') && !moving.has(o)) return false; }
    if (here.length) { if (!push(next(c), list)) return false; list.push(...here); } return true;
  };
  let any = false; const act = [{ me: true }, ...s.obj.filter(o => has(o[0], 'Y'))]; const pos = a => a.me === true ? s.me : a[1];
  act.sort((a, b) => { const v = c => (c % L.w) * dx + Math.floor(c / L.w) * dy; return v(pos(b)) - v(pos(a)); });
  const doneMove = new Set();
  for (const a of act) { if (doneMove.has(a)) continue; const n = next(pos(a)), list = []; if (!push(n, list)) continue; if (list.some(o => doneMove.has(o))) continue; for (const o of list) { o[1] = next(o[1]); doneMove.add(o); } if (a.me === true) s.me = n; else { a[1] = n; doneMove.add(a); } any = true; }
  if (!any) return null;
  const Q = rulesOf(L, s), q = (k, p) => Q[k]?.includes(p); let dead = false;
  for (const o of s.obj.filter(o => q(o[0], 'K'))) { if (!s.obj.includes(o)) continue; const c = o[1]; if (s.me === c) { dead = true; continue; } const t = s.tag.findIndex(x => x[1] === c), j = s.obj.findIndex(x => x !== o && x[1] === c && !q(x[0], 'K')); if (t < 0 && j < 0) continue; const rm = t < 0 ? s.obj[j] : null; if (t >= 0) s.tag.splice(t, 1); s.obj = s.obj.filter(x => x !== o && x !== rm); }
  for (const o of s.obj) if (q(o[0], 'X') && o[1] === s.me) dead = true;
  const mine = [s.me, ...s.obj.filter(o => q(o[0], 'Y')).map(o => o[1])];
  s.dead = dead; s.win = !dead && s.obj.some(o => q(o[0], 'G') && (mine.includes(o[1])) && (o[1] === s.me || s.obj.some(x => x !== o && q(x[0], 'Y') && x[1] === o[1])));
  return s;
}
export const key = s => s.me + '|' + s.obj.map(o => o[0] + o[1]).sort().join() + '|' + s.tag.map(o => o[0] + o[1]).sort().join();
export function solve(L, from, limit = 60000) {
  const q = [[from, -1, -1]], seen = new Set([key(from)]);
  for (let i = 0; i < q.length && q.length < limit; i++) for (let d = 0; d < 4; d++) { const s = move(L, q[i][0], d); if (!s || s.dead) continue; const k = key(s); if (seen.has(k)) continue; seen.add(k); q.push([s, i, d]); if (s.win) { const path = []; for (let j = q.length - 1; j > 0; j = q[j][1]) path.push(q[j][2]); return { path: path.reverse(), states: seen.size }; } }
  return null;
}
export async function generate(d, rng, opt = {}) {
  const { LEVELS } = await import('./koto-levels.js'); if (opt.id != null) return { ...LEVELS[opt.id], id: opt.id }; const c = Math.min(LEVELS.length - 1, d / 36 * LEVELS.length), done = new Set(opt.skip || []);
  const all = LEVELS.map((L, i) => ({ ...L, id: i })).filter(L => !done.has(L.id)), src = all.length ? all : LEVELS.map((L, i) => ({ ...L, id: i }));
  src.sort((a, b) => Math.abs(a.id - c) - Math.abs(b.id - c)); return rng.pick(src.slice(0, 5));
}
