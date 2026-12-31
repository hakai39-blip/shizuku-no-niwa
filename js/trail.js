// 分かれ道の旅。1段ごとに2つ前後の行き先から1つ選んで進み、最後の関門をこえると宝箱。
import { makeRng, clamp } from './rng.js';
import { targetD, ORDER, ODD, gain } from './economy.js';
const NAMES = ['しずくの小道', '朝つゆの坂', 'ほたる川', '風の尾根', '苔むした石段', '月見の丘', '霧の橋', '木の実ばやし', '星くず街道', '雨あがりの谷'];
export const shape = n => n === 0 ? [2, 2, 1] : n < 3 ? [2, 3, 2, 1] : [2, 3, 2, 3, 1];
export const nextOf = (a, b, i) => b === 1 ? [0] : a < b ? [i, i + 1] : a > b ? (i === 0 ? [0] : i === a - 1 ? [b - 1] : [i - 1, i]) : [...Array(b).keys()];
export function reachable(t) { if (!t || t.pos >= t.layers.length) return []; return t.pos === 0 ? t.layers[0].map((_, i) => i) : nextOf(t.layers[t.pos - 1].length, t.layers[t.pos].length, t.path[t.pos - 1]); }
export function ensureTrail(save, seed = (Math.random() * 2 ** 32) >>> 0) {
  if (!save.trail) {
    const n = save.trails, rng = makeRng(seed), W = shape(n), seen = t => save.skill[t].n, wild = save.open.filter(t => ODD.includes(t) && seen(t) >= 4), fresh = save.open.filter(t => !save.skill[t].n); let last = [], lastM = [];
    const layers = W.map((w, l) => { // 同じ段のパズルと素材は重ねない。前の段とも、できるだけ変える
      const by = (all, old) => { const s = rng.shuffle(all.slice()); return [...s.filter(x => !old.includes(x)), ...s.filter(x => old.includes(x))].slice(0, w); };
      const ts = by(save.open, last), ms = by(['w', 's', 'l', 'n'], lastM), hard = w === 1 ? -1 : rng.int(w);
      const old = last; if (l === 1 && fresh.length && !ts.includes(fresh[0])) ts[0] = fresh[0]; last = ts; lastM = ms;
      if (w === 1) { const known = save.open.filter(t => seen(t) >= 2 && !old.includes(t)); if (known.length && seen(ts[0]) < 2) ts[0] = rng.pick(known); } // 関門は、慣れたパズルから
      const odd = n >= 5 && l === 3 && wild.length > 0; if (odd && !wild.includes(ts[hard])) { const o = wild.filter(t => !ts.includes(t)); if (o.length) ts[hard] = rng.pick(o); }
      return ts.map((t, i) => { const k = w === 1 ? 'gate' : !seen(t) ? 'easy' : i === hard && seen(t) >= 3 ? (odd && wild.includes(t) ? 'odd' : 'hard') : rng() < 0.3 ? 'easy' : 'normal'; return { t, m: ms[i], k, o: k === 'odd' || (k === 'gate' && n >= 10 && wild.includes(t)), s: rng.int(2 ** 31), d: null }; });
    });
    save.trail = { name: NAMES[n % NAMES.length], layers, pos: 0, path: [] };
  }
  for (const x of save.trail.layers[save.trail.pos] || []) x.d ??= targetD(save.skill[x.t], x.k, save.opt.base);
  return save.trail;
}
export const chest = n => { const v = 8 + Math.round(Math.min(n, 20) * 0.5); return { w: v, s: v, l: v, n: v, x: 3 }; };
// 1マス進む。旅が終わったら宝箱と新しいパズルを返す
export function advance(save, i) {
  const t = save.trail; t.path.push(i); t.pos++; if (t.pos < t.layers.length) { ensureTrail(save); return null; }
  const box = chest(save.trails); gain(save.mats, box); save.road = [...(save.road || []), [save.trails, t.path.slice()]].slice(-8); save.trails++; const unlock = (save.trails <= 3 || save.trails % 2) && ORDER.find(x => !save.open.includes(x)) || null; // 3つめまでは毎回、その後は旅2つごとに増える
  if (unlock) { save.open.push(unlock); const p = save.open.filter(x => save.skill[x].n); if (!save.skill[unlock].n) save.skill[unlock].r = clamp(p.reduce((a, x) => a + save.skill[x].r, 0) / Math.max(1, p.length) * 0.4, 0, 6); }
  const name = t.name; save.trail = null; ensureTrail(save); return { box, unlock, name };
}
