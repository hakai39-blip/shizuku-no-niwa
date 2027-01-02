import assert from 'node:assert';
import { makeRng } from '../js/rng.js';
import * as P from '../js/gen/pipes.js';
import * as Q from '../js/gen/queens.js';
import * as N from '../js/gen/nonogram.js';
import * as S from '../js/gen/sort.js';
import * as M from '../js/gen/mines.js';
import * as K from '../js/gen/koto.js';
import { LEVELS } from '../js/gen/koto-levels.js';
import { preview, rulesOf } from '../js/rules.js';
const per = +process.argv[2] || 12, only = process.argv[3];
const check = {
  mines(p, d) { assert(M.simulate(p)); assert(d >= M.NO3_FROM || p.rules.global !== 'no3', '3連なしは難だけ'); assert(p.deep <= M.deepFor(d)); return p.deep; },
  pipes(p) { assert(P.isSolved(p, p.sol)); assert(!P.isSolved(p, p.start)); return p.w * p.h; },
  queens(p) { assert.equal(Q.countSolutions(p.n, p.reg), 1); assert(Q.grade(p.n, p.reg)); assert.equal(new Set(p.reg).size, p.n); return p.score; },
  nonogram(p) { const s = N.solve(p.n, p.rows, p.cols); assert(s); p.sol.forEach((v, i) => assert.equal(s.on[Math.floor(i / p.n)] >> (i % p.n) & 1, v)); return p.effort * p.n; },
  sort(p) { const t = p.tubes.map(x => x.slice()); for (const [a, b] of S.solve(t, p.cap)) { assert(S.canPour(t, a, b, p.cap)); S.pour(t, a, b, p.cap); } assert(S.isSolved(t, p.cap)); return p.moves; },
};
for (const [name, G] of Object.entries({ pipes: P, queens: Q, nonogram: N, sort: S, mines: M })) {
  if (only && only !== name) continue;
  const row = []; let worst = 0;
  for (let d = 0; d <= 39; d += 3) {
    let sum = 0;
    for (let s = 0; s < per; s++) {
      const t = performance.now(), p = G.generate(d, makeRng(d * 1000 + s));
      worst = Math.max(worst, performance.now() - t); sum += check[name](p, d);
      const names = l => l.map(r => r.name).join(); assert.equal(names(preview(name, d, d * 1000 + s)), names(rulesOf(name, p)), name + ' の条件予告');
    }
    row.push((sum / per).toFixed(1));
  }
  console.log(name.padEnd(9), '難しさ d=0,3..39:', row.join(' '), '| 最長生成', worst.toFixed(0) + 'ms');
}
if (!only || only === 'koto') { let len = 0; LEVELS.forEach((l, i) => { let s = K.start(l); assert(K.rulesOf(l, s).some(r => !r[0] && !r[1]), 'ぽたはわたし ' + i); for (const [j, c] of [...l.s].entries()) { s = K.move(l, s, 'URDL'.indexOf(c)); assert(s && !s.dead && s.win === (j === l.s.length - 1), '答えの手順 ' + i); } len += l.s.length; }); console.log('koto', LEVELS.length + '面 全面クリア可, 平均手数', (len / LEVELS.length).toFixed(1)); }
console.log('OK');
