import { h } from './dom.js';
import { attacks } from '../gen/queens.js';
import { around } from '../gen/hbed.js';
const COL = ['#f7b9b2', '#b8dcf2', '#c9e3a6', '#fbdf93', '#d5c4f0', '#a9e0d2', '#f8c791', '#f3bfdc', '#d2cdbf', '#b4c1e8'];
const FL = '<svg viewBox="-50 -50 100 100"><g>' + [0, 60, 120, 180, 240, 300].map(a => `<ellipse cx="0" cy="-21" rx="12" ry="17" transform="rotate(${a})"/>`).join('') + '</g><circle r="11"/></svg>';
export function mount(el, p, st, api) {
  const n = p.n, N = n * n, s = st || { m: new Array(N).fill(0) }, hist = [], clue = i => p.clue?.[i]; let over = false;
  const board = h('div', { class: 'queens', style: `--w:${n};--h:${n}` });
  const cells = p.reg.map((g, i) => {
    const x = i % n, y = Math.floor(i / n), b = [y === 0 || p.reg[i - n] !== g, x === n - 1 || p.reg[i + 1] !== g, y === n - 1 || p.reg[i + n] !== g, x === 0 || p.reg[i - 1] !== g];
    const e = h('div', { class: 'qc', style: `background:${g < 0 ? '#fdfbf0' : COL[g]};border-width:${b.map(v => v ? '2px' : '.5px').join(' ')};border-color:${b.map(v => v ? '#33544a' : 'rgba(51,84,74,.22)').join(' ')}`, html: FL }); if (clue(i) != null) { e.classList.add('clue'); e.append(h('b', {}, clue(i))); } board.append(e); return e;
  });
  el.append(board);
  const auto = i => api.opt.autox && s.m[i] !== 2 && s.m.some((v, q) => v === 2 && attacks(n, p.reg, q, i));
  const paint = () => {
    const fl = s.m.flatMap((v, i) => v === 2 ? [i] : []);
    const bad = new Set(fl.filter(a => fl.some(b => attacks(n, p.reg, a, b))));
    cells.forEach((e, i) => { e.classList.toggle('f', s.m[i] === 2); e.classList.toggle('x', s.m[i] === 1 || auto(i)); e.classList.toggle('bad', bad.has(i)); });
    let fine = true; if (p.clue) { const a = new Array(n).fill(99); fl.forEach(i => { a[Math.floor(i / n)] = i % n; }); p.clue.forEach((v, i) => { if (v == null) return; const c = around(n, i, a); if (c !== v) fine = false; cells[i].classList.toggle('okc', c === v && (v > 0 || fl.length === n)); cells[i].classList.toggle('over', c > v || (fl.length === n && c !== v)); }); }
    api.info(`花 ${fl.length} / ${n}`);
    if (fl.length === n && !bad.size && fine && !over) { over = true; api.win(); }
  };
  const push = () => { hist.push(s.m.slice()); if (hist.length > 200) hist.shift(); };
  let start = -1, drag = false, val = 1;
  const at = e => { const r = board.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * n), y = Math.floor((e.clientY - r.top) / r.height * n); return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x; };
  board.addEventListener('pointerdown', e => { if (over) return; start = at(e); drag = false; try { board.setPointerCapture(e.pointerId); } catch {} });
  board.addEventListener('pointermove', e => {
    if (start < 0 || over) return; const i = at(e); if (i < 0 || (i === start && !drag)) return;
    const mark = c => { if (clue(c) == null && s.m[c] !== 2 && s.m[c] !== val) { s.m[c] = val; api.sfx('mark'); } };
    if (!drag) { drag = true; push(); val = s.m[start] === 1 ? 0 : 1; mark(start); } mark(i); paint();
  });
  board.addEventListener('pointerup', () => {
    if (start < 0 || over) return; const i = start; start = -1; if (drag) return api.change();
    if (clue(i) != null) { api.sfx('no'); return api.toast('数字のマスには植えられません'); } if (auto(i)) { api.sfx('no'); return api.toast('ここには植えられません（ほかの花と重なります）'); }
    push(); s.m[i] = (s.m[i] + 1) % 3; api.sfx(s.m[i] === 2 ? 'put' : 'mark'); api.buzz(6); paint(); api.change();
  });
  board.addEventListener('pointercancel', () => { start = -1; });
  paint();
  const good = i => p.sol[Math.floor(i / n)] === i % n;
  return {
    state: () => s,
    undo() { const o = hist.pop(); if (!o) return false; s.m = o; paint(); },
    restart() { push(); s.m.fill(0); paint(); },
    hint() {
      const wrong = s.m.flatMap((v, i) => v === 2 && !good(i) ? [i] : []); push();
      if (wrong.length) { wrong.forEach(i => { s.m[i] = 1; cells[i].classList.add('flash'); }); paint(); return '間違った場所の花を抜きました'; }
      const rest = [...Array(N).keys()].filter(i => good(i) && s.m[i] !== 2); if (!rest.length) return false;
      const i = rest[Math.floor(Math.random() * rest.length)]; s.m[i] = 2; cells[i].classList.add('flash'); paint(); return '花をひとつ植えました';
    },
    solve() { s.m = s.m.map((_, i) => good(i) ? 2 : 0); paint(); },
  };
}
export const size = p => [p.n, p.n];
export const help = p => p.clue ? ['各行と各列に、花をちょうど1つずつ植えます。花どうしは、ななめも含めてとなり合えません。', '色のついたエリアにも、花は1つずつ。白いマスのエリアの形は消えていて、分かりません。', 'かわりに、数字は「まわり8マスにある花の数」。数字のマスには植えられません。', '数が合うと緑、多すぎると赤になります。', 'タップで「×」→「花」→「なし」。なぞると×をまとめて付けられます。'] : ['各行・各列・各色のエリアに、花をちょうど1つずつ植えます。', '花どうしは、ななめも含めてとなり合えません。', 'タップで「×」→「花」→「なし」。なぞると×をまとめて付けられます。'];
