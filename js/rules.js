// 問題につく「条件」。旅の地図での予告と、パズル画面の札で同じ文を使う。
import { makeRng } from './rng.js';
import * as mines from './gen/mines.js';
import * as latin from './gen/latin.js';
import * as weigh from './gen/weigh.js';
import * as liar from './gen/liar.js';
import * as pipes from './gen/pipes.js';
import * as nonogram from './gen/nonogram.js';
import { params as sortP } from './gen/sort.js';
const T = {
  wrap: { name: 'ループ', text: '左右の端、上下の端どうしがつながっています。' },
  twin: { name: 'ふたごタイル', text: '同じ印のタイルは、いっしょに回ります。' },
  hide: { name: '数字かくし', text: '「?」の列は数字がかくれています。ほかの列から推理します。' },
  sand: { name: 'かくれ砂', text: '「?」の砂は、上の砂をどかすと色が分かります。' },
  lie: { name: 'まちがい札', text: '札のうち、ちょうど1枚だけが間違っています。どれかは分かりません。' },
  whim: { name: 'きまぐれ1匹', text: '正直者は2つとも本当、うそつきは2つともうそ。きまぐれは1匹だけいて、本当とうそを1つずつ言います。' },
};
const list = (type, r) => type === 'mines' ? [...r.clue.map(k => mines.CLUES[k]), ...(r.global ? [mines.GLOBALS[r.global]] : [])]
  : type === 'latin' ? [...r.kinds.map(k => latin.KINDS[k]), ...(r.diag ? [latin.DIAG] : [])]
  : Object.keys(T).filter(k => r[k]).map(k => T[k]);
export function preview(type, d, seed) {
  const g = makeRng(seed), m = { mines, latin, weigh, pipes, nonogram }[type];
  if (type === 'sort') return list(type, { sand: sortP(d).hidden > 0 }); if (type === 'liar') return list(type, liar.pickRules(d)); return m ? list(type, m.pickRules(d, g)) : [];
}
export function rulesOf(type, p) {
  if (type === 'pipes') return list(type, { wrap: p.wrap, twin: !!p.twin }); if (type === 'nonogram') return list(type, { hide: p.hide }); if (type === 'sort') return list(type, { sand: p.hidden?.flat().some(Boolean) });
  return p.rules ? list(type, p.rules) : [];
}
