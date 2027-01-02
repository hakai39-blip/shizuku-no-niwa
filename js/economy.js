// 難易度の自動調整・報酬・庭の計算。画面に依存しない（tests/economy.mjs から同じものを使う）。
import { clamp, makeRng, hashStr } from './rng.js';
import { ITEM, GARDENS, LAND, landCost, levelNeed, MAX_LV, NEXT_LV, ANIMALS, SCENES, SCENE_STARS, PUZZLES } from './catalog.js';

export const TYPES = Object.keys(PUZZLES);
export const MODES = {
  easy: { name: 'やさしめ', off: -2, mul: 0.8, grow: 0.5 },
  normal: { name: 'ふつう', off: 0, mul: 1, grow: 1 },
  hard: { name: 'むずかしめ', off: 4, mul: 1.3, grow: 1.6 },
  gate: { name: '関門', off: 6, mul: 1.5, grow: 1.8 },
  odd: { name: '超難問', off: 9, mul: 1.9, grow: 1.8 },
};
// はじめから遊べるパズルと、旅を1つ終えるごとに増えていく順番
export const START = ['pipes', 'mines', 'queens'], ORDER = ['hue', 'koto', 'moons', 'tsuki', 'secret', 'slide', 'nonogram', 'hbed', 'deep', 'sort', 'cube'];
// 「超難問」になるパズル。旅の6つめから、4問以上解いたパズルで道に現れる
export const ODD = ['hue', 'moons', 'secret', 'slide', 'hbed', 'deep', 'cube'];
const WAVE = [0, 0.5, 1, -1, 0, 1.5]; // 緩急
export const MAX_D = 40;
export const BASE = { low: ['ひかえめ', -3], mid: ['ふつう', 0], high: ['高め', 5], top: ['とても高い', 10] };
export const newOpt = () => ({ se: true, bgm: false, vib: true, base: 'mid', talk: true, autox: true, sym: true, gfx: 'high' });

export function newSave() {
  return {
    v: 1, mats: { w: 15, s: 30, l: 0, n: 15, x: 0 }, cur: 0,
    gardens: GARDENS.map(() => ({ land: 0, cells: {} })),
    inv: {}, scenes: [], best: GARDENS.map(() => 1), rewarded: GARDENS.map(() => 1),
    skill: Object.fromEntries(TYPES.map(t => [t, { r: 0, n: 0 }])),
    daily: null, days: 0, solved: 0, plays: {}, time: 'auto', seen: {}, opt: newOpt(), trail: null, trails: 0, bal: 2, open: START.slice(), koto: [], kotoV: 2, intro: 0,
  };
}

// そのパズルを解いた数が少ないうちは、腕前や「難」「関門」の上乗せを弱め、1問ごとに2Lvずつしか上がらないようにする
export function targetD(skill, mode, base = 'mid') {
  const { r, n } = skill, warm = Math.min(1, n / 6), off = MODES[mode].off, up = Math.min(1, 0.25 + r / 18) * warm, b = BASE[base][1];
  const d = r * (0.4 + 0.6 * warm) + WAVE[n % WAVE.length] * warm + (off > 0 ? off * up : off) + b;
  return clamp(n < 6 ? Math.min(d, 0.9 + n * 2 + Math.max(0, b)) : d, 0, MAX_D);
}
export const parTime = (type, d) => ({ pipes: 25, queens: 35, nonogram: 40, sort: 40, mines: 45, koto: 110, tsuki: 75, hue: 45, slide: 90, deep: 60, cube: 70, moons: 70, hbed: 60, secret: 90 })[type] * (1 + d * 0.22);
export const reward = (d, mode, hints) => Math.round((12 + d * 1.1) * MODES[mode].mul * (hints ? 1 : 1.2));

// 解いた結果で腕前を更新。速い・ヒントなしなら早く上がり、苦戦したら止まるか少し下がる
export function updateSkill(skill, type, d, mode, sec, hints) {
  const base = skill.r < 5 ? 0.7 : skill.r < 12 ? 0.45 : 0.32;
  const t = sec / parTime(type, d);
  let g = base * MODES[mode].grow * (t < 0.5 && !hints ? 2 : t < 1 ? 1.3 : t > 4 ? 0 : t > 2.5 ? 0.4 : 1);
  if (hints >= 5) g = -0.8; else if (hints >= 3) g = -0.3; else if (hints) g *= 0.6;
  skill.r = clamp(skill.r + g, 0, 34); skill.n++;
}
export const giveUp = skill => { skill.r = Math.max(0, skill.r - 0.8); };

export const canPay = (mats, cost) => Object.entries(cost).every(([k, v]) => mats[k] >= v);
export const pay = (mats, cost) => { for (const k in cost) mats[k] -= cost[k]; };
export const gain = (mats, g) => { for (const k in g) mats[k] += g[k]; };

export function beauty(garden) {
  const cnt = {}; let sum = 0;
  for (const c of Object.values(garden.cells)) {
    const k = cnt[c.id] = (cnt[c.id] || 0) + 1;
    sum += ITEM[c.id].beauty * Math.max(0.25, 0.9 ** (k - 1)); // 同じ物ばかりだと伸びにくい
  }
  return Math.round(sum);
}
export function levelOf(g, b) { let l = 1; while (l < MAX_LV && b >= levelNeed(g, l + 1)) l++; return l; }
export const itemOpen = (save, it) => save.best[it.g] >= it.lv && gardenOpen(save, it.g);
export const gardenOpen = (save, g) => g === 0 || save.best[g - 1] >= NEXT_LV;
export const inLand = (garden, x, z) => { const h = (LAND[garden.land] - 1) / 2; return Math.abs(x) <= h && Math.abs(z) <= h; };
export { landCost };

// 庭の変化を反映し、新しくひらいたものを返す
export function refresh(save, g) {
  const ev = [], garden = save.gardens[g], lv = levelOf(g, beauty(garden));
  for (let l = save.best[g] + 1; l <= lv; l++) {
    const bonus = { x: 2 + (l === MAX_LV ? 10 : 0) };
    gain(save.mats, bonus); save.best[g] = l;
    ev.push({ type: 'level', g, lv: l, bonus,
      items: Object.values(ITEM).filter(i => i.g === g && i.lv === l),
      animals: ANIMALS.filter(a => a.g === g && a.lv === l),
      garden: l === NEXT_LV && GARDENS[g + 1] ? g + 1 : null });
  }
  for (const s of SCENES) if (!save.scenes.includes(s.id) && sceneIn(garden, s)) {
    save.scenes.push(s.id); gain(save.mats, { x: SCENE_STARS }); ev.push({ type: 'scene', scene: s });
  }
  return ev;
}
function sceneIn(garden, s) {
  for (const k in garden.cells) if (garden.cells[k].id === s.a) {
    const [x, z] = k.split(',').map(Number);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (garden.cells[(x + dx) + ',' + (z + dz)]?.id === s.b) return true;
  }
  return false;
}

export const dateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// 日替わりのおねがい。3つで星のかけら、休んでも損はしない
export function ensureDaily(save, key = dateKey()) {
  if (save.daily?.key === key) return false;
  const rng = makeRng(hashStr(key));
  save.daily = { key, pet: {}, all: false, tasks: [
    { kind: 'step', need: 3, have: 0 },
    rng() < 0.5 ? { kind: 'nohint', need: 2, have: 0 } : { kind: 'hard', need: 1, have: 0 },
    { kind: 'gate', need: 1, have: 0 },
  ] };
  save.days++;
  const b = 10 + Math.min(30, save.days);
  save.daily.gift = { w: b, s: b, l: b, n: b };
  gain(save.mats, save.daily.gift);
  return true;
}
export function dailyProgress(save, type, hints, mode, free) {
  const done = [];
  for (const t of save.daily.tasks) {
    if (t.have >= t.need) continue;
    if (t.kind === 'type' && t.type === type) t.have++;
    else if (t.kind === 'step' && !free) t.have++;
    else if (t.kind === 'nohint' && !hints) t.have++;
    else if (t.kind === 'hard' && ['hard', 'gate', 'odd'].includes(mode)) t.have++;
    else if (t.kind === 'gate' && mode === 'gate') t.have++;
    else if (t.kind === 'variety' && !t.set.includes(type)) { t.set.push(type); t.have++; }
    if (t.have >= t.need) { done.push(t); save.mats.x += 1; }
  }
  if (!save.daily.all && save.daily.tasks.every(t => t.have >= t.need)) { save.daily.all = true; save.mats.x += 2; }
  return done;
}
