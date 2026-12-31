// 1日に解く数ごとに、全部の庭が完成するまでの日数を見積もる
import * as E from '../js/economy.js';
import { ITEMS, GARDENS, LAND } from '../js/catalog.js';
import { makeRng } from '../js/rng.js';
import { ensureTrail, reachable, advance } from '../js/trail.js';
function sim(perDay, seed = 1) {
  const s = E.newSave(), rng = makeRng(seed), log = []; let day = 0, solved = 0;
  while (day < 1000 && s.best[4] < 10) {
    day++; E.ensureDaily(s, 'day' + day);
    for (let i = 0; i < perDay; i++) {
      const t = ensureTrail(s, (rng() * 2 ** 32) >>> 0), can = reachable(t); // 足りない素材の道を選びがち
      const pick = rng() < 0.6 ? can.slice().sort((a, b) => s.mats[t.layers[t.pos][a].m] - s.mats[t.layers[t.pos][b].m])[0] : rng.pick(can), x = t.layers[t.pos][pick], sk = s.skill[x.t], h = rng() < 0.3 ? 1 : 0;
      E.gain(s.mats, { [x.m]: E.reward(x.d, x.k, h) }); E.updateSkill(sk, x.t, x.d, x.k, E.parTime(x.t, x.d) * (0.6 + rng() * 2), h); E.dailyProgress(s, x.t, h, x.k, false); advance(s, pick); solved++;
      let g = 0; while (g < 4 && E.gardenOpen(s, g + 1)) g++;
      for (let guard = 0; guard < 50; guard++) {
        const G = s.gardens[g], free = [], half = (LAND[G.land] - 1) / 2;
        for (let x = -half; x <= half; x++) for (let z = -half; z <= half; z++) if (!G.cells[x + ',' + z]) free.push(x + ',' + z);
        if (free.length < LAND[G.land] ** 2 * 0.3 && G.land < 3) { const c = E.landCost(g, G.land + 1); if (E.canPay(s.mats, c)) { E.pay(s.mats, c); G.land++; continue; } }
        const buy = ITEMS.filter(i => E.itemOpen(s, i) && E.canPay(s.mats, i.cost));
        if (!buy.length) break;
        const it = rng.pick(buy);
        if (!free.length) { // 安い物をしまって場所を作る
          const k = Object.keys(G.cells).sort((a, b) => ITEMS.find(i => i.id === G.cells[a].id).beauty - ITEMS.find(i => i.id === G.cells[b].id).beauty)[0];
          if (ITEMS.find(i => i.id === G.cells[k].id).beauty >= it.beauty) break;
          delete G.cells[k]; free.push(k);
        }
        E.pay(s.mats, it.cost); G.cells[rng.pick(free)] = { id: it.id, r: 0 };
        for (const e of E.refresh(s, g)) if (e.type === 'level' && (e.lv === 7 || e.lv === 10)) log.push(`庭${g + 1}Lv${e.lv}:${day}日`);
      }
    }
  }
  return { perDay, day, solved, trails: s.trails, skill: E.TYPES.map(t => s.skill[t].r.toFixed(0)).join('/'), log: log.join(' ') };
}
for (const p of [4, 8, 15]) console.log(JSON.stringify(sim(p)));
const r = sim(8); if (r.day < 75 || r.day > 240) { console.error('ペースが想定外'); process.exit(1); }
