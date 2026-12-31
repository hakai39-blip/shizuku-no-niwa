import { h } from './dom.js';
import { holds } from '../gen/weigh.js';
const SH = ['<circle r="34"/>', '<path d="M0-38 37 28H-37Z"/>', '<rect x="-31" y="-31" width="62" height="62" rx="6"/>', '<path d="M0-42 36 0 0 42-36 0Z"/>', '<path d="M0-40 11-13 40-11 18 8 25 37 0 21-25 37-18 8-40-11-11-13Z"/>', '<path d="M-18-34H18L38 0 18 34H-18L-38 0Z"/>', '<path d="M0 36C-52 2-34-34-10-32-2-31 0-22 0-20 0-22 2-31 10-32 34-34 52 2 0 36Z"/>'], CO = ['#e2604f', '#2f86c5', '#e3a51d', '#4d9b4b', '#8b62cd', '#c96a2c', '#d85c96'];
const g = i => `<svg viewBox="-50 -50 100 100" fill="${CO[i]}">${SH[i]}</svg>`;
const text = c => { const a = g(c.a), b = c.b != null ? g(c.b) : '', x = c.c != null ? g(c.c) : '', d = c.d != null ? g(c.d) : ''; return { lt: `${a}＜${b}`, sum: `${a}＋${b}＝${c.v}`, diff: `${a}と${b}の差は${c.v}`, eq: `${a}＋${b}＝${x}`, gt: `${a}＋${b}＞${x}＋${d}`, even: `${a}は偶数`, odd: `${a}は奇数`, mid: `${b}は${a}と${x}の間`, dbl: `${a}は${b}の2倍` }[c.k]; };
export function mount(el, p, st, api) {
  const n = p.n, s = st || { m: new Array(n * n).fill(0), off: [] }, hist = []; let over = false; s.off ||= [];
  const clues = p.clues.map((c, i) => h('button', { class: 'wc', html: text(c), onclick() { const k = s.off.indexOf(i); if (k < 0) s.off.push(i); else s.off.splice(k, 1); api.sfx('mark'); paint(); api.change(); } }));
  const cells = [], grid = h('div', { class: 'wg', style: `--w:${n + 1}` }, h('span'), Array.from({ length: n }, (_, v) => h('span', { class: 'wh' }, v + 1)), Array.from({ length: n }, (_, a) => [h('span', { class: 'ws', html: g(a) }), Array.from({ length: n }, (_, v) => { const i = a * n + v, e = h('button', { class: 'wx', 'aria-label': `石${a + 1}は${v + 1}`, onclick: () => tap(i) }); cells[i] = e; return e; })]));
  el.append(h('div', { class: 'weigh' }, h('div', { class: 'wcs' }, clues), grid));
  const auto = i => s.m[i] !== 2 && s.m.some((v, j) => v === 2 && j !== i && (j % n === i % n || Math.floor(j / n) === Math.floor(i / n)));
  const paint = () => {
    const r = Array.from({ length: n }, (_, a) => { const v = s.m.slice(a * n, a * n + n).indexOf(2); return v < 0 ? null : v + 1; }); cells.forEach((e, i) => { e.textContent = s.m[i] === 2 ? '○' : s.m[i] === 1 || auto(i) ? '×' : ''; e.classList.toggle('ok', s.m[i] === 2); });
    const full = !r.includes(null); clues.forEach((e, i) => { e.classList.toggle('off', s.off.includes(i)); const c = p.clues[i], known = [c.a, c.b, c.c, c.d].every(x => x == null || r[x]); e.classList.toggle('ng', known && !holds(c, r)); e.classList.toggle('good', known && holds(c, r)); });
    api.info(`決まった石 ${r.filter(Boolean).length} / ${n}`); if (full && !over) { if (r.every((v, i) => v === p.sol[i])) { over = true; api.win(); } else api.toast(p.rules.lie ? '合わない札がちょうど1枚になる組み合わせをさがしましょう' : '赤い札と合っていません'); }
  };
  const tap = i => { if (over) return; if (auto(i)) { api.sfx('no'); return; } hist.push(s.m.slice()); s.m[i] = (s.m[i] + 1) % 3; api.sfx(s.m[i] === 2 ? 'put' : 'mark'); paint(); api.change(); }; paint();
  return { state: () => s, undo() { const o = hist.pop(); if (!o) return false; s.m = o; paint(); }, restart() { hist.push(s.m.slice()); s.m.fill(0); s.off = []; paint(); },
    hint() { hist.push(s.m.slice()); const ok = i => p.sol[Math.floor(i / n)] === i % n + 1, w = s.m.flatMap((v, i) => (v === 2 && !ok(i)) || (v === 1 && ok(i)) ? [i] : []); if (w.length) { w.forEach(i => { s.m[i] = 0; cells[i].classList.add('flash'); }); paint(); return '間違った印を消しました'; } const r = s.m.flatMap((v, i) => ok(i) && v !== 2 ? [i] : []); if (!r.length) return false; const i = r[Math.floor(Math.random() * r.length)]; s.m[i] = 2; cells[i].classList.add('flash'); paint(); return '石の重さをひとつ教えました'; },
    solve() { s.m = s.m.map((_, i) => p.sol[Math.floor(i / n)] === i % n + 1 ? 2 : 0); paint(); } };
}
export const size = p => [p.n + 1, p.n + 1 + Math.ceil(p.clues.length / 2) * 0.95 + 0.5];
export const help = p => [`石の重さは1〜${p.n}で、すべてちがいます。札を手がかりに当てましょう。`, '表のマスをタップすると「×」→「○」→「なし」。○を付けると、同じ行と列は自動で×になります。', '石が決まると、合う札は緑、合わない札は赤になります。札をタップすると、使い終わった目印に薄くできます。'];
