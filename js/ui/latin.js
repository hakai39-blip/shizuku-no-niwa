import { h } from './dom.js';
import { lineCells } from '../gen/latin.js';
export function mount(el, p, st, api) {
  const n = p.n, N = n * n, s = st || { v: p.given.slice(), memo: new Array(N).fill(0) }, hist = []; let over = false, sel = p.given.indexOf(0), memo = false;
  const wrap = h('div', { class: 'latin', style: `--w:${n}` }), cells = [...Array(N).keys()].map(i => h('button', { class: 'lc' + (p.given[i] ? ' giv' : '') + (p.rules.diag && (i % (n + 1) === 0 || (i % (n - 1) === 0 && i && i < N - 1)) ? ' dia' : ''), style: `grid-area:${Math.floor(i / n) + 2}/${i % n + 2}`, onclick() { sel = i; api.sfx('mark'); paint(); } })); wrap.append(...cells);
  for (let l = 0; l < 2 * n; l++) { const k = l % n + 2, row = l < n; (p.view[l] || []).forEach((v, e) => { if (v) wrap.append(h('span', { class: 'lv2', style: row ? `grid-area:${k}/${e ? n + 2 : 1}` : `grid-area:${e ? n + 2 : 1}/${k}` }, v)); });
    for (const [i, d] of p.lt[l] || []) wrap.append(h('span', { class: 'lm' + (row ? '' : ' v'), style: row ? `grid-area:${k}/${i + 2}` : `grid-area:${i + 2}/${k}` }, d < 0 ? '<' : '>')); for (const i of p.dots?.[l] || []) wrap.append(h('span', { class: 'lm dot' + (row ? '' : ' v'), style: row ? `grid-area:${k}/${i + 2}` : `grid-area:${i + 2}/${k}` })); }
  el.append(wrap); const mb = h('button', { class: 'key memo', 'aria-pressed': 'false', onclick() { memo = !memo; mb.setAttribute('aria-pressed', String(memo)); api.sfx('mark'); } }, 'メモ');
  api.tools(h('div', { class: 'keys' }, Array.from({ length: n }, (_, k) => h('button', { class: 'key', onclick: () => put(k + 1) }, k + 1)), h('button', { class: 'key', 'aria-label': '消す', onclick: () => put(0) }, '消'), mb));
  const L = Array.from({ length: p.rules.diag ? 2 * n + 2 : 2 * n }, (_, l) => lineCells(n, l));
  const paint = () => {
    const bad = new Set(); for (const c of L) for (const a of c) for (const b of c) if (a !== b && s.v[a] && s.v[a] === s.v[b]) bad.add(a);
    cells.forEach((e, i) => { e.classList.toggle('sel', i === sel); e.classList.toggle('bad', bad.has(i)); if (s.v[i]) e.textContent = s.v[i]; else e.replaceChildren(h('small', {}, Array.from({ length: n }, (_, k) => s.memo[i] >> k & 1 ? k + 1 : '').join(''))); });
    const c = s.v.filter(Boolean).length; api.info(`うまったマス ${c} / ${N}`); if (c === N && !over) { if (s.v.every((v, i) => v === p.sol[i])) { over = true; api.win(); } else api.toast('どこかが手がかりと合っていません'); }
  };
  const push = () => hist.push(JSON.stringify([s.v, s.memo]));
  const put = v => { if (over || sel < 0 || p.given[sel]) return; push(); if (memo && v) { s.memo[sel] ^= 1 << (v - 1); s.v[sel] = 0; } else { s.v[sel] = s.v[sel] === v ? 0 : v; if (!v) s.memo[sel] = 0; else if (s.v[sel]) for (const c of L) if (c.includes(sel)) for (const i of c) s.memo[i] &= ~(1 << (v - 1)); } api.sfx(v ? 'put' : 'mark'); paint(); api.change(); }; paint();
  return { state: () => s, undo() { const o = hist.pop(); if (!o) return false; [s.v, s.memo] = JSON.parse(o); paint(); }, restart() { push(); s.v = p.given.slice(); s.memo.fill(0); paint(); },
    hint() { push(); const w = s.v.flatMap((v, i) => v && v !== p.sol[i] ? [i] : []); if (w.length) { w.forEach(i => { s.v[i] = 0; cells[i].classList.add('flash'); }); paint(); return `間違い ${w.length} マスを消しました`; } const e = s.v.flatMap((v, i) => v ? [] : [i]); if (!e.length) return false; const i = s.v[sel] === 0 ? sel : e[Math.floor(Math.random() * e.length)]; s.v[i] = p.sol[i]; sel = i; cells[i].classList.add('flash'); paint(); return '選んでいるマスの数を教えました'; },
    solve() { s.v = p.sol.slice(); paint(); } };
}
export const size = p => [p.n + 1.3, p.n + 1.3];
export const help = p => [`各行・各列に、1〜${p.n}を1つずつ入れます。`, 'マスを選んで、下の数字を押します。「メモ」で候補を小さく書けます。', '手がかりの読み方は、上の「条件」の札をタップすると確認できます。'];
