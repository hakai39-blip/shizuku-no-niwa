import { h } from './dom.js';
import { clueOf } from '../gen/nonogram.js';
export function mount(el, p, st, api) {
  const n = p.n, s = st || { m: new Array(n * n).fill(0) }, hist = []; let over = false, pen = 1;
  const mr = Math.max(...p.rows.map(r => r?.length || 1)), mc = Math.max(...p.cols.map(r => r?.length || 1));
  const wrap = h('div', { class: 'nono', style: `--w:${n};--h:${n};--mr:${mr};--mc:${mc}` });
  const mk = (cl, c) => h('div', { class: 'cl ' + c }, (cl || ['?']).map(v => h('b', {}, v)));
  const C = p.cols.map(c => mk(c, 'cc')), R = p.rows.map(c => mk(c, 'cr'));
  const board = h('div', { class: 'ng' }), cells = p.sol.map((_, i) => { const x = i % n, y = Math.floor(i / n); const e = h('div', { class: 'nc' + (n > 5 && x % 5 === 4 && x < n - 1 ? ' br' : '') + (n > 5 && y % 5 === 4 && y < n - 1 ? ' bb' : '') }); board.append(e); return e; });
  wrap.append(h('div', { class: 'corner' }), h('div', { class: 'ctop' }, C), h('div', { class: 'cleft' }, R), board);
  const pens = [1, 2].map(v => h('button', { class: 'pen p' + v, onclick() { pen = v; pens.forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === v)); api.sfx('mark'); } }, h('i'), v === 1 ? '灯す' : '×をつける'));
  pens[0].setAttribute('aria-pressed', true); pens[1].setAttribute('aria-pressed', false);
  el.append(wrap); api.tools(h('div', { class: 'pens' }, pens));
  const row = y => s.m.slice(y * n, y * n + n).map(v => v === 1), col = x => s.m.filter((_, i) => i % n === x).map(v => v === 1);
  const paint = () => {
    cells.forEach((e, i) => { e.classList.toggle('on', s.m[i] === 1); e.classList.toggle('x', s.m[i] === 2); });
    let ok = 0;
    for (let i = 0; i < n; i++) { const a = !p.rows[i] || clueOf(row(i)).join() === p.rows[i].join(), b = !p.cols[i] || clueOf(col(i)).join() === p.cols[i].join(); R[i].classList.toggle('ok', a && !!p.rows[i]); C[i].classList.toggle('ok', b && !!p.cols[i]); ok += a + b; }
    api.info(`そろった列 ${ok} / ${2 * n}`);
    if (ok === 2 * n && !over) { over = true; wrap.classList.add('done'); api.win(); }
  };
  const push = () => { hist.push(s.m.slice()); if (hist.length > 200) hist.shift(); };
  const at = e => { const r = board.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * n), y = Math.floor((e.clientY - r.top) / r.height * n); return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x; };
  let from = null, to = 0, start = -1, axis = 0;
  const set = i => { if (i >= 0 && s.m[i] === from && from !== to) { s.m[i] = to; api.sfx('mark'); api.buzz(5); return true; } };
  board.addEventListener('pointerdown', e => { if (over) return; const i = at(e); if (i < 0) return; try { board.setPointerCapture(e.pointerId); } catch {} push(); start = i; axis = 0; from = s.m[i]; to = from === 0 ? pen : 0; set(i); paint(); });
  board.addEventListener('pointermove', e => {
    if (from == null || over) return; let i = at(e); if (i < 0 || i === start) return;
    const x = i % n, y = Math.floor(i / n), sx = start % n, sy = Math.floor(start / n); if (!axis) axis = Math.abs(x - sx) >= Math.abs(y - sy) ? 1 : 2; // 最初に動いた向きへまっすぐ
    const a = axis === 1 ? sx : sy, b = axis === 1 ? x : y; let ch = false; for (let k = Math.min(a, b); k <= Math.max(a, b); k++) ch = set(axis === 1 ? sy * n + k : k * n + sx) || ch; if (ch) paint();
  });
  const end = () => { if (from == null) return; from = null; api.change(); };
  board.addEventListener('pointerup', end); board.addEventListener('pointercancel', end);
  paint();
  return {
    state: () => s,
    undo() { const o = hist.pop(); if (!o) return false; s.m = o; paint(); },
    restart() { push(); s.m.fill(0); paint(); },
    hint() {
      push(); const wrong = s.m.flatMap((v, i) => (v === 1 && !p.sol[i]) || (v === 2 && p.sol[i]) ? [i] : []);
      if (wrong.length) { wrong.forEach(i => { s.m[i] = 0; cells[i].classList.add('flash'); }); paint(); return `間違い ${wrong.length} マスを消しました`; }
      let best = -1, bc = 0; for (let y = 0; y < n; y++) { const c = row(y).filter((v, x) => !v && p.sol[y * n + x]).length; if (c > bc) { bc = c; best = y; } }
      if (best < 0) return false; for (let x = 0; x < n; x++) { const i = best * n + x; s.m[i] = p.sol[i] ? 1 : 2; cells[i].classList.add('flash'); } paint(); return `上から${best + 1}行目を灯しました`;
    },
    solve() { s.m = p.sol.map(v => v ? 1 : 0); paint(); },
  };
}
// 数字の分も含めた大きさ
export const size = p => [p.n + 0.52 * Math.max(...p.rows.map(r => r?.length || 1)) + 0.2, p.n + 0.62 * Math.max(...p.cols.map(r => r?.length || 1)) + 0.2];
export const help = () => ['数字は、その列で続けて灯すマスの数です。「3 1」なら、3マス続けて灯し、1マス以上あけて1マス。', 'なぞるとまとめて塗れます。灯らないと分かったマスには×を付けておくと便利です。', 'すべての数字がそろうと絵が灯ります。'];
