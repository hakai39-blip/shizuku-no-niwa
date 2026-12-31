import { h, longPress } from './dom.js';
import { rot, reach, isSolved, DX, DY } from '../gen/pipes.js';
const svg = (m, src) => {
  let s = ''; for (let k = 0; k < 4; k++) if (m >> k & 1) s += `M0 0L${DX[k] * 50} ${DY[k] * 50}`;
  const end = [1, 2, 4, 8].includes(m), petals = [0, 72, 144, 216, 288].map(a => `<circle cx="0" cy="-17" r="12" transform="rotate(${a})"/>`).join('');
  return `<svg viewBox="-50 -50 100 100"><path class="wall" d="${s}"/><path class="water" d="${s}"/>${src ? '<circle class="src" r="27"/><circle class="src2" r="13"/>' : end ? `<circle class="bud" r="17"/><g class="petal">${petals}<circle class="core" r="10"/></g>` : ''}</svg>`;
};
export function mount(el, p, st, api) {
  const s = st || { t: p.start.slice(), pin: p.start.map(() => 0) };
  const turn = p.start.map(() => 0), hist = [];
  const board = h('div', { class: 'pipes' + (p.wrap ? ' wrap' : ''), style: `--w:${p.w};--h:${p.h}` });
  const tiles = p.start.map((m, i) => { // 表示は現在の向きを基準に、回した回数だけ足す
    const e = h('div', { class: 'pt', html: svg(s.t[i], i === p.src) }); board.append(e); return e;
  });
  el.append(board);
  const mate = i => p.twin?.[i] ? p.twin.findIndex((t, j) => t === p.twin[i] && j !== i) : -1; p.twin?.forEach((t, i) => { if (t) tiles[i].append(h('b', { class: 'tw t' + t }, 'ABCDEFGH'[t - 1])); });
  const paint = () => {
    const { seen, order } = reach(p, s.t); const rank = new Map(order.map((c, i) => [c, i]));
    tiles.forEach((e, i) => { e.classList.toggle('wet', !!seen[i]); e.classList.toggle('pin', !!s.pin[i]); e.style.setProperty('--dl', Math.min(500, (rank.get(i) || 0) * 9) + 'ms'); e.firstChild.style.transform = `rotate(${turn[i] * 90}deg)`; });
    api.info(`${order.length} / ${s.t.length} マスに水`);
    if (order.length === s.t.length && !over) { over = true; api.win(); }
  };
  let over = false, held = -1; const hold = longPress(() => { const i = held; if (i >= 0 && s.pin[i] !== 2) { s.pin[i] = s.pin[i] ? 0 : 1; api.buzz(15); api.sfx('mark'); held = -1; paint(); api.change(); } });
  const at = e => { const r = board.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * p.w), y = Math.floor((e.clientY - r.top) / r.height * p.h); return x < 0 || y < 0 || x >= p.w || y >= p.h ? -1 : y * p.w + x; };
  const spin = (i, k) => { s.t[i] = rot(s.t[i], k + 4); turn[i] += k; }, both = (i, k) => { spin(i, k); const j = mate(i); if (j >= 0) spin(j, k); };
  board.addEventListener('pointerdown', e => { if (over) return; held = at(e); hold.start(); });
  board.addEventListener('pointerup', e => { hold.stop(); const i = at(e); if (over || i < 0 || i !== held) return; held = -1; if (s.pin[i] || (mate(i) >= 0 && s.pin[mate(i)])) { api.sfx('no'); return; } both(i, 1); hist.push(i); api.sfx('tap'); api.buzz(6); paint(); api.change(); });
  board.addEventListener('pointercancel', () => { hold.stop(); held = -1; });
  paint();
  return {
    state: () => s,
    undo() { const i = hist.pop(); if (i == null) return false; both(i, -1); paint(); },
    restart() { p.start.forEach((m, i) => { if (s.pin[i] === 2) return; s.pin[i] = 0; while (s.t[i] !== m) spin(i, 1); }); hist.length = 0; paint(); },
    hint() {
      const { order } = reach(p, s.t), cand = [...order, ...s.t.keys()], i = cand.find(c => s.t[c] !== p.sol[c]);
      if (i == null) return false; const j = mate(i); let k = 0; while (k < 4 && !(rot(s.t[i], k) === p.sol[i] && (j < 0 || rot(s.t[j], k) === p.sol[j]))) k++;
      both(i, k); s.pin[i] = 2; if (j >= 0) s.pin[j] = 2; hist.length = 0; tiles[i].classList.add('flash'); paint(); return '正しい向きに固定しました';
    },
    solve() { p.sol.forEach((m, i) => { s.t[i] = m; }); paint(); },
  };
}
export const size = p => [p.w, p.h];
export const help = p => ['タップでタイルが回ります。中央のみなもとから、すべてのマスに水を届けたら完成。', '長押しすると向きを固定できます。', ];
