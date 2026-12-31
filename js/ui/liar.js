import { h } from './dom.js';
import { say } from '../gen/liar.js';
export const WHO = [['rabbit', 'うさぎ'], ['cat', 'ねこ'], ['duck', 'あひる'], ['fox', 'きつね'], ['tanuki', 'たぬき'], ['penguin', 'ペンギン'], ['bear', 'しろくま']];
export function mount(el, p, st, api) {
  const s = st || { r: new Array(p.n).fill(null) }, hist = []; let over = false; const roles = p.rules.whim ? [[1, '正直'], [0, 'うそ'], [2, 'きまぐれ']] : [[1, '正直'], [0, 'うそ']];
  const cards = p.says.map((ss, i) => { const bs = roles.map(([v, t]) => h('button', { class: 'r' + v, onclick() { if (over) return; hist.push(s.r.slice()); s.r[i] = s.r[i] === v ? null : v; api.sfx('mark'); paint(); api.change(); } }, t)); const e = h('div', { class: 'who' }, h('img', { src: api.img(WHO[i][0]), alt: '' }), h('div', { class: 'say' }, h('b', {}, WHO[i][1]), ss.map(x => h('p', {}, '「' + say(x, j => j === i ? 'わたし' : WHO[j][1]) + '」'))), h('div', { class: 'roles' }, bs)); e.bs = bs; return e; });
  el.append(h('div', { class: 'liars' + (p.rules.two ? ' twice' : '') }, p.count != null ? h('p', { class: 'fact' }, `うそつきは、ちょうど${p.count}匹います`) : null, cards));
  const go = h('button', { class: 'btn', onclick() { if (over) return; if (s.r.includes(null)) return api.toast('全員の正体を決めてから答えましょう'); if (s.r.every((v, i) => v === p.sol[i])) { over = true; api.win(); } else { api.miss(); api.sfx('no'); api.toast('どこかにくいちがいがあります'); } } }, 'これで答える'); api.tools(go);
  const paint = () => { cards.forEach((c, i) => { c.dataset.r = s.r[i] ?? ''; c.bs.forEach((b, k) => b.setAttribute('aria-pressed', String(s.r[i] === roles[k][0]))); }); api.info(`決めた数 ${s.r.filter(v => v !== null).length} / ${p.n}`); }; paint();
  return { state: () => s, undo() { const o = hist.pop(); if (!o) return false; s.r = o; paint(); }, restart() { hist.push(s.r.slice()); s.r.fill(null); paint(); },
    hint() { let i = s.r.findIndex((v, k) => v !== null && v !== p.sol[k]); if (i < 0) i = s.r.indexOf(null); if (i < 0) return false; hist.push(s.r.slice()); s.r[i] = p.sol[i]; cards[i].classList.add('flash'); paint(); return `${WHO[i][1]}の正体を教えました`; }, solve() { s.r = p.sol.slice(); paint(); go.click(); } };
}
export const scroll = true;
export const size = () => [8, 8];
export const help = p => ['正直者は本当のことだけ、うそつきはうそだけを言います。全員の正体を決めて「これで答える」。', '「もしこの子が正直なら…」と仮定して、くいちがいが出たら逆だと分かります。', '「もしAなら、B」は、Aでなければ本当のことになります。', ...(p.rules.whim ? ['きまぐれは必ず1匹。2つの発言のうち、片方だけが本当です。「うそつき」の数には入りません。'] : [])];
