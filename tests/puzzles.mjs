import assert from 'node:assert';
import { makeRng } from '../js/rng.js';
import * as P from '../js/gen/pipes.js';
import * as Q from '../js/gen/queens.js';
import * as N from '../js/gen/nonogram.js';
import * as S from '../js/gen/sort.js';
import * as M from '../js/gen/mines.js';
import * as L from '../js/gen/liar.js';
import * as W from '../js/gen/weigh.js';
import * as T from '../js/gen/latin.js';
import * as K from '../js/gen/koto.js';
import { LEVELS } from '../js/gen/koto-levels.js';
import { preview, rulesOf } from '../js/rules.js';
const per = +process.argv[2] || 12, only = process.argv[3];
const check = {
  mines(p) { assert(M.simulate(p)); return p.score; },
  liar(p) { assert.deepEqual(L.answers(p), [p.sol]); return p.hard; },
  weigh(p) { assert.deepEqual(W.answers(p), [p.sol]); return p.clues.length; },
  latin(p) { assert.deepEqual(T.solve(p).sol, p.sol); return p.score; },
  pipes(p) { assert(P.isSolved(p, p.sol)); assert(!P.isSolved(p, p.start)); return p.w * p.h; },
  queens(p) { assert.equal(Q.countSolutions(p.n, p.reg), 1); assert(Q.grade(p.n, p.reg)); assert.equal(new Set(p.reg).size, p.n); return p.score; },
  nonogram(p) { const s = N.solve(p.n, p.rows, p.cols); assert(s); p.sol.forEach((v, i) => assert.equal(s.on[Math.floor(i / p.n)] >> (i % p.n) & 1, v)); return p.effort * p.n; },
  sort(p) { const t = p.tubes.map(x => x.slice()); for (const [a, b] of S.solve(t, p.cap)) { assert(S.canPour(t, a, b, p.cap)); S.pour(t, a, b, p.cap); } assert(S.isSolved(t, p.cap)); return p.moves; },
};
for (const [name, G] of Object.entries({ pipes: P, queens: Q, nonogram: N, sort: S, mines: M, liar: L, weigh: W, latin: T })) {
  if (only && only !== name) continue;
  const row = []; let worst = 0;
  for (let d = 0; d <= 39; d += 3) {
    let sum = 0;
    for (let s = 0; s < per; s++) {
      const t = performance.now(), p = G.generate(d, makeRng(d * 1000 + s));
      worst = Math.max(worst, performance.now() - t); sum += check[name](p);
      const names = l => l.map(r => r.name).join(); if (name !== 'sort') assert.equal(names(preview(name, d, d * 1000 + s)), names(rulesOf(name, p)), name + ' の条件予告');
    }
    row.push((sum / per).toFixed(1));
  }
  console.log(name.padEnd(9), '難しさ d=0,3..39:', row.join(' '), '| 最長生成', worst.toFixed(0) + 'ms');
}
if (!only || only === 'koto') { const [a, b] = [+process.argv[4] || 0, +process.argv[5] || LEVELS.length]; let len = 0; LEVELS.slice(a, b).forEach((l, i) => { const r = K.solve(l, K.start(l), 60000); assert(r, '解けない面 ' + (a + i)); len += r.path.length; }); console.log('koto', a, '-', b, '全面クリア可, 平均手数', (len / LEVELS.slice(a, b).length).toFixed(1)); }
console.log('OK');
