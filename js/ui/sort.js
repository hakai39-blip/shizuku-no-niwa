import { h } from './dom.js';
import { canPour, done, isSolved, solve, topRun } from '../gen/sort.js';
const COL = ['#ef6a5b', '#4aa3df', '#f7c33c', '#62b562', '#9b74d8', '#f39ac1', '#f08a35', '#2f6f86', '#b9e08a', '#8a5a44', '#a9d9ee', '#5b5f77'];
const SYM = '●▲■◆★✚▬▼◇○△□';
export function mount(el, p, st, api) {
  const s = st || { t: p.tubes.map(t => t.slice()), hid: p.hidden.map(t => t.slice()) }, hist = [], cap = p.cap; let sel = -1, over = false, plan = new Map();
  const n = p.tubes.length, per = perRow(n);
  const board = h('div', { class: 'sort', style: `--per:${per};--cap:${cap}` });
  const tubes = s.t.map((_, i) => { const e = h('button', { class: 'tube', 'aria-label': `びん${i + 1}`, onclick: () => tap(i) }); board.append(e); return e; });
  el.append(board);
  const paint = (into = -1, k = 0) => {
    tubes.forEach((e, i) => {
      e.replaceChildren(...s.t[i].map((c, j) => s.hid[i][j] ? h('i', { class: 'q' }, '?') : h('i', { class: i === into && j >= s.t[i].length - k ? 'new' : '', style: `background:${COL[c]}` }, h('em', {}, SYM[c]))));
      e.classList.toggle('sel', i === sel); e.classList.toggle('full', done(s.t[i], cap) && !s.hid[i].some(Boolean));
      e.classList.toggle('can', sel >= 0 && canPour(s.t, sel, i, cap));
    });
    api.info(`そろったびん ${s.t.filter(t => done(t, cap)).length} / ${p.colors}`);
    if (isSolved(s.t, cap) && !over) { over = true; api.win(); }
  };
  const snap = () => { hist.push(JSON.stringify([s.t, s.hid])); if (hist.length > 300) hist.shift(); };
  function move(a, b) {
    snap(); const vis = s.hid[a].length - 1 - s.hid[a].lastIndexOf(1), k = Math.min(topRun(s.t[a]), cap - s.t[b].length, vis);
    for (let i = 0; i < k; i++) { s.t[b].push(s.t[a].pop()); s.hid[a].pop(); s.hid[b].push(0); }
    if (s.hid[a].length) s.hid[a][s.hid[a].length - 1] = 0;
    sel = -1; api.sfx(done(s.t[b], cap) ? 'jar' : 'pour'); api.buzz(8); paint(b, k); api.change();
    if (!over && !s.t.some((_, x) => s.t.some((_, y) => canPour(s.t, x, y, cap)))) api.toast('動かせる砂がなくなりました。「もどす」でやり直せます');
  }
  function tap(i) {
    if (over) return;
    if (sel < 0) { if (!s.t[i].length || done(s.t[i], cap)) return; sel = i; api.sfx('tap'); return paint(); }
    if (sel === i) { sel = -1; return paint(); }
    if (canPour(s.t, sel, i, cap)) return move(sel, i);
    if (s.t[i].length && !done(s.t[i], cap)) { sel = i; api.sfx('tap'); } else { sel = -1; api.sfx('no'); } paint();
  }
  paint();
  return {
    state: () => s,
    undo() { const o = hist.pop(); if (!o) return false; [s.t, s.hid] = JSON.parse(o); sel = -1; paint(); },
    restart() { snap(); s.t = p.tubes.map(t => t.slice()); s.hid = p.hidden.map(t => t.slice()); sel = -1; paint(); },
    hint() {
      const K = () => JSON.stringify(s.t); let mv = plan.get(K());
      if (!mv) {
        const path = solve(s.t, cap, 15000);
        if (!path) { if (hist.length) { this.undo(); return 'ここからは解けないので、1手もどしました'; } this.restart(); return '行き止まりなので、最初の形にもどしました'; }
        const t = s.t.map(x => x.slice()); for (const [a, b] of path) { plan.set(JSON.stringify(t), [a, b]); const k = Math.min(topRun(t[a]), cap - t[b].length); for (let i = 0; i < k; i++) t[b].push(t[a].pop()); } mv = plan.get(K());
      }
      if (!mv) return false; move(...mv); return '砂をひとつ動かしました';
    },
    solve() { for (let g = 0; g < 600 && !over; g++) this.hint(); },
  };
}
const perRow = n => n <= 5 ? n : n <= 10 ? Math.ceil(n / 2) : Math.min(7, Math.ceil(n / 2));
export const size = p => { const n = p.tubes.length, per = perRow(n); return [per * 1.32, Math.ceil(n / per) * (p.cap * 0.86 + 0.95)]; };
export const help = p => ['びんをタップして選び、注ぎたいびんをタップ。', '上の砂が同じ色か、空のびんにだけ注げます。1つのびんを同じ色で満たせば完成。', ...(p.hidden?.flat().some(Boolean) ? ['「?」の砂は、上の砂をどかすと色が分かります。'] : [])];
