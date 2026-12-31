import { h, longPress } from './dom.js';
import { sees, isDark, deduce, CLUES, GLOBALS } from '../gen/mines.js';
const MARK = { basic: '', cross: '＋', far: '遠', heavy: '重', liar: '±1', parity: '', diff: '差' };
const FLY = '<svg viewBox="-50 -50 100 100"><circle r="34" class="aura"/><ellipse cx="-13" cy="-8" rx="17" ry="10" transform="rotate(35)" class="wing"/><ellipse cx="13" cy="-8" rx="17" ry="10" transform="rotate(-35)" class="wing"/><ellipse cy="-4" rx="8" ry="13" class="bod"/><ellipse cy="13" rx="9" ry="12" class="lit"/></svg>';
export function mount(el, p, st, api) {
  const n = p.n, N = n * n, s = st || { open: p.given.slice(), flag: [], bad: [] }, hist = [], shade = p.rules.clue.some(k => k === 'heavy' || k === 'diff'); let over = false, pen = 1, plan = null, timer = 0;
  const board = h('div', { class: 'mines', style: `--w:${n}` }), cells = [...Array(N).keys()].map(i => { const e = h('div', { class: 'mc' + (shade && isDark(n, i) ? ' dk' : '') }); board.append(e); return e; }); el.append(board);
  const pens = [1, 2].map(v => h('button', { class: 'pen', onclick() { pen = v; pens.forEach((b, i) => b.setAttribute('aria-pressed', String(i + 1 === v))); api.sfx('mark'); } }, v === 1 ? 'あける' : 'ほたるの印')); pens.forEach((b, i) => b.setAttribute('aria-pressed', String(!i))); api.tools(h('div', { class: 'pens' }, pens));
  const paint = () => {
    cells.forEach((e, i) => {
      const o = s.open.includes(i), f = s.flag.includes(i) || s.bad.includes(i) || (over && p.sol[i]), c = p.clue[i]; e.classList.toggle('open', o); e.classList.toggle('fly', !!f); e.classList.toggle('bad', s.bad.includes(i));
      const k = (o ? 'o' : f ? 'f' : ''); if (e.dataset.k === k) return; e.dataset.k = k;
      e.innerHTML = o ? (c ? `<b class="k-${c[0]}">${c[0] === 'parity' ? (c[1] ? '奇' : '偶') : c[1]}</b>${MARK[c[0]] ? `<i>${MARK[c[0]]}</i>` : ''}` : '<b class="q">安全</b>') : f ? FLY : '';
    });
    api.info(`ほたる ${p.total - s.flag.length - s.bad.length}匹・あと${N - p.total - s.open.length}マス`);
    if (s.open.length === N - p.total && !over) { over = true; board.classList.add('done'); paint(); api.win(); }
  };
  const push = () => { hist.push([s.open.slice(), s.flag.slice()]); }; const look = l => { cells.forEach((e, i) => e.classList.toggle('see', l.includes(i))); clearTimeout(timer); timer = setTimeout(() => cells.forEach(e => e.classList.remove('see')), 2600); };
  const flag = i => { if (s.open.includes(i) || s.bad.includes(i)) return; push(); const k = s.flag.indexOf(i); if (k < 0) s.flag.push(i); else s.flag.splice(k, 1); api.sfx('mark'); api.buzz(8); paint(); api.change(); };
  const openIt = i => { if (s.flag.includes(i) || s.bad.includes(i)) return; if (p.sol[i]) { s.bad.push(i); api.miss(); api.sfx('no'); api.buzz(40); api.toast('ほたるをおどろかせてしまいました'); } else { push(); s.open.push(i); api.sfx('tap'); api.buzz(6); } plan = null; paint(); api.change(); };
  const at = e => { const r = board.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * n), y = Math.floor((e.clientY - r.top) / r.height * n); return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x; };
  let down = -1; const lp = longPress(() => { if (down >= 0) { const i = down; down = -1; flag(i); } });
  board.addEventListener('pointerdown', e => { if (over) return; down = at(e); lp.start(); });
  board.addEventListener('pointerup', e => { lp.stop(); const i = at(e); if (over || i < 0 || i !== down) return; down = -1; if (s.open.includes(i)) { if (p.clue[i]) look([i, ...sees(n, i, p.clue[i][0])]); else api.toast('ここにほたるはいません。まわりの数はひみつです'); return; } pen === 1 ? openIt(i) : flag(i); });
  board.addEventListener('pointercancel', () => { lp.stop(); down = -1; });
  paint();
  return {
    state: () => s, undo() { const o = hist.pop(); if (!o) return false; [s.open, s.flag] = o; plan = null; paint(); }, restart() { hist.length = 0; s.open = p.given.slice(); s.flag = []; plan = null; paint(); },
    hint() { // 1回目は注目する場所、2回目で実際にあける
      if (plan) { const c = plan; plan = null; push(); s.open.push(c); cells[c].classList.add('flash'); paint(); return { t: 'ここは安全でした', free: true }; }
      const w = s.flag.filter(i => !p.sol[i]); if (w.length) { push(); s.flag = s.flag.filter(i => p.sol[i]); paint(); return `まちがった印を${w.length}つ外しました`; }
      const r = deduce(p, s.open); if (!r) return false; plan = r.cell; cells[r.cell].classList.add('flash'); setTimeout(() => cells[r.cell].classList.remove('flash'), 1000); const last = 'もう一度ヒントを押すとあけます';
      if (typeof r.src === 'number') { look([r.src, ...sees(n, r.src, p.clue[r.src][0])]); return `光っている数字に注目。印のマスは安全と分かります。${last}`; }
      if (r.src === 'g') return `条件「${GLOBALS[p.rules.global].name}」から、印のマスは安全です。${last}`; if (r.src === 'total') return `残りのほたるの数を数えてみましょう。${last}`;
      return `印のマスに「ほたるがいる」と仮定すると、つじつまが合わなくなります。${last}`;
    },
    solve() { s.open = p.sol.flatMap((v, i) => v ? [] : [i]); paint(); },
  };
}
export const size = p => [p.n, p.n];
export const help = p => ['ほたるがいないマスを、すべてあけたら完成。運だめしは要りません。必ず推理で決まります。', '数字の数え方は、上の「条件」の札で変わります。', '上に出ている「ほたる○匹」（盤全体の残り）も手がかりです。終盤は、残りの数から決まることがあります。', ...(p.clue.some((c, i) => !c && !p.sol[i]) ? ['「安全」と出たマスに、ほたるはいません。まわりの数だけが、ひみつです。ほかの数字を考えるとき、そのマスは「いない」と数えてください。'] : []), 'あけた数字をタップすると、その数字が見ている範囲が光ります。', '長押しか「ほたるの印」で、いると思うマスに印を付けられます。'];
