import { h, icon } from './dom.js';
import { test, text, active } from '../gen/secret.js';
const PIC = { 1: '<g fill="#e5566b">' + [0, 72, 144, 216, 288].map(a => `<circle cy="-15" r="11" transform="rotate(${a})"/>`).join('') + '</g><circle r="9" fill="#ffd54d"/>', 2: '<path d="M-24 18-27-2-12-20 8-23 25-6 24 18Z" fill="#7d8894"/><path d="M-12-20 8-23 12-8-9-3Z" fill="#a9b3bd"/>', 3: '<path d="M0-28 8-9 28-8 13 5 18 25 0 14-18 25-13 5-28-8-8-9Z" fill="#f2b21a" stroke="#b57b00" stroke-width="3" stroke-linejoin="round"/>' };
const pt = (b, c) => [c % b.w * 100 + 50, Math.floor(c / b.w) * 100 + 50];
function draw(b, P, cls = '', ghost) { // 盤と線
  const line = q => 'M' + q.map(c => pt(b, c).join(' ')).join('L');
  return `<svg class="${cls}" viewBox="0 0 ${b.w * 100} ${b.h * 100}">${b.g.map((v, i) => { const [x, y] = pt(b, i); return `<rect x="${x - 47}" y="${y - 47}" width="94" height="94" rx="16" class="sq"/>`; }).join('')}${ghost?.length ? `<path d="${line(ghost)}" class="gh"/>` : ''}${P?.length ? `<path d="${line(P)}" class="ln"/><circle cx="${pt(b, P[0])[0]}" cy="${pt(b, P[0])[1]}" r="33" class="st"/>` : ''}${b.g.map((v, i) => v ? `<g transform="translate(${pt(b, i)})">${PIC[v]}</g>` : '').join('')}${P?.length > 1 ? (() => { const [x, y] = pt(b, P.at(-1)), [a, c] = pt(b, P.at(-2)), r = Math.atan2(y - c, x - a) * 180 / Math.PI; return `<circle cx="${x}" cy="${y}" r="36" class="en"/><path d="M-15-24 24 0-15 24Z" class="hd" transform="translate(${(x + a) / 2} ${(y + c) / 2}) rotate(${r})"/>`; })() : ''}</svg>`;
}
const FL = '<svg viewBox="-30 -30 60 60"><g class="bl">' + [0, 60, 120, 180, 240, 300].map(a => `<ellipse cy="-15" rx="8.500" ry="12" transform="rotate(${a})"/>`).join('') + '<circle r="8" class="c"/></g><path class="bd" d="M0-20C14-6 14 12 0 18-14 12-14-6 0-20Z"/></svg>';
export function mount(el, p, st, api) {
  const s = st || { k: 0, tries: [], show: p.rules.map(() => false), done: {}, ghost: {} }, n = p.boards.length; let over = false, wait = 0, view = null, P = [], judging = false;
  if (!s.done) { s.done = {}; for (let i = 0; i < s.k; i++) s.done[i] = p.boards[i].sol; } if (typeof s.ghost !== 'object') s.ghost = {}; s.k = Math.min(s.k, n - 1); // 前の版のつづき
  const marks = h('div', { class: 'secs' }), main = h('div', { class: 'smain' }), hold = h('div', { class: 'shold', style: `--mh:${Math.max(3, ...p.boards.map(b => b.h))}` }, main), log = h('div', { class: 'slog' }), dots = h('div', { class: 'sdots' }, p.boards.map((_, i) => h('button', { 'aria-label': `${i + 1}枚目`, onclick: () => goto(i) }, i + 1)));
  const prev = h('button', { class: 'snav', 'aria-label': '前の盤', onclick: () => goto(s.k - 1) }, icon('back')), next = h('button', { class: 'snav nxt', 'aria-label': 'つぎの盤', onclick: () => goto(s.k + 1) }, icon('back'));
  el.append(h('div', { class: 'secret' }, h('div', { class: 'stop' }, prev, dots, next), marks, hold, log));
  const B = () => p.boards[s.k], A = (b = B()) => active(p, b), judgeOf = (b, L) => L.length > 1 ? A(b).map(r => test(r, b, L)) : null, left = () => p.boards.findIndex((_, i) => !s.done[i]);
  const goto = k => { if (k < 0 || k >= n || k === s.k || over) return; clearTimeout(wait); wait = 0; const more = A(p.boards[k]).length - A().length; s.k = k; view = null; P = (s.done[k] || []).slice(); api.sfx('tap'); paint(); api.change(); return more; };
  const paint = () => {
    const b = B(), t = view != null ? s.tries[view] : null, L = t ? t.P : P, r = judging ? null : judgeOf(b, L), g = s.ghost[s.k]; main.style.cssText = `--w:${b.w};--h:${b.h}`; main.innerHTML = draw(b, L, '', g ? b.sol.slice(0, g > 1 ? 99 : Math.ceil(b.sol.length / 2)) : null);
    const list = A(); if (marks.children.length !== list.length) marks.replaceChildren(...list.map(() => h('div', { class: 'sec1' }, h('i', { html: FL }), h('span')))); [...marks.children].forEach((e, i) => { e.className = 'sec1' + (r ? r[i] ? ' ok' : ' ng' : ''); e.lastChild.textContent = s.show[i] || over ? text(p.rules[i]) : `ひみつ${i + 1}`; }); marks.classList.toggle('told', list.some((_, i) => s.show[i]) || over);
    [...dots.children].forEach((e, i) => { e.className = (s.done[i] ? 'on' : '') + (i === s.k ? ' now' : ''); }); prev.disabled = s.k === 0; next.disabled = s.k === n - 1;
    log.replaceChildren(...(s.tries.length ? s.tries.map((t, i) => h('button', { class: view === i ? 'on' : '', 'aria-label': `${t.k + 1}枚目でためした線`, onclick() { if (over || wait) return; if (view === i) { view = null; P = []; } else { s.k = t.k; view = i; P = []; } api.sfx('tap'); paint(); } }, h('span', { html: draw(p.boards[t.k], t.P, 'mini') }), h('em', {}, t.r.map(v => h('i', { class: v ? 'ok' : '' }))))).reverse() : [h('p', {}, 'ためした線は、ここに並びます')]));
    api.info(`咲いた盤 ${Object.keys(s.done).length} / ${n}`);
  };
  const judge = () => {
    judging = false; if (P.length < 2) { P = []; return paint(); } const r = judgeOf(B(), P); s.tries.push({ k: s.k, P: P.slice(), r }); if (s.tries.length > 40) s.tries.shift();
    if (!r.every(Boolean)) { api.sfx('no'); paint(); return api.change(); } const again = !!s.done[s.k]; s.done[s.k] = P.slice(); delete s.ghost[s.k]; api.sfx('jar'); api.buzz([15, 30, 15]);
    if (left() < 0) { over = true; paint(); return api.win(); } paint(); api.change(); if (again) return;
    wait = setTimeout(() => { wait = 0; const k = s.k + 1 < n && !s.done[s.k + 1] ? s.k + 1 : left(), more = goto(k); api.sfx('hint'); api.toast(more > 0 ? '花が増えた！ 新しい決まりが加わったよ' : '決まりはずっと同じ。盤だけが変わるよ', 1900); }, 900);
  };
  let on = false; const at = e => { const r = main.getBoundingClientRect(), b = B(), x = Math.floor((e.clientX - r.left) / r.width * b.w), y = Math.floor((e.clientY - r.top) / r.height * b.h); return x < 0 || y < 0 || x >= b.w || y >= b.h ? -1 : y * b.w + x; };
  const to = c => { const b = B(); for (let g = 0; g < 9; g++) { const l = P.at(-1); if (l === c) return; const dx = c % b.w - l % b.w, dy = Math.floor(c / b.w) - Math.floor(l / b.w), q = l + (Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * b.w); if (P.length > 1 && P.at(-2) === q) P.pop(); else if (P.includes(q)) return; else P.push(q); api.sfx('mark'); } };
  main.addEventListener('pointerdown', e => { if (over || wait) return; const c = at(e); if (c < 0) return; try { main.setPointerCapture(e.pointerId); } catch {} on = judging = true; if (view != null) { view = null; P = []; } if (s.done[s.k] || !(P.length > 1 && P.at(-1) === c)) P = [c]; paint(); });
  main.addEventListener('pointermove', e => { if (!on) return; const c = at(e); if (c >= 0 && c !== P.at(-1)) { to(c); paint(); } }); main.addEventListener('pointerup', () => { if (on) { on = false; judge(); } }); main.addEventListener('pointercancel', () => { on = judging = false; P = []; paint(); }); P = (s.done[s.k] || []).slice(); paint();
  return {
    state: () => s, destroy() { clearTimeout(wait); }, undo() { if (wait || !P.length) return false; P = []; view = null; paint(); }, restart() { clearTimeout(wait); wait = 0; s.k = 0; s.tries = []; s.ghost = {}; s.done = {}; P = []; view = null; paint(); },
    hint() { if (wait) return false; const i = A().findIndex((_, i) => !s.show[i]); if (i >= 0) { s.show[i] = true; paint(); return `ひみつ${i + 1}は「${text(p.rules[i])}」`; } s.ghost[s.k] = Math.min(2, (s.ghost[s.k] || 0) + 1); paint(); return s.ghost[s.k] > 1 ? '答えの線をうすく出しました' : '答えの線を半分だけ、うすく出しました'; },
    after: () => h('div', { class: 'told2' }, h('b', {}, 'ひみつの決まりは…'), p.rules.map(r => h('p', {}, text(r)))),
    solve() { clearTimeout(wait); wait = 0; view = null; p.boards.forEach((b, i) => { s.done[i] = b.sol; }); s.k = n - 1; delete s.done[s.k]; P = B().sol.slice(); judge(); },
  };
}
export function size(p, W, H) { const m = Math.max(3, ...p.boards.map(b => b.h)), c = Math.max(20, (H - 24 - 210) / m); return [Math.max(...p.boards.map(b => b.w)) + 0.2, (H - 24) / c]; }
export const help = () => ['盤をなぞって、1本の線を引きます。守るべき「ひみつの決まり」は、教えてもらえません。', '指をはなすと、決まりの数だけある花のうち、守れたものが咲きます。どこを変えたら花が変わるかを見くらべて、決まりを見ぬきましょう。', '決まりの数は最初から最後まで同じです。はじめの盤は短い線で咲きます。最後の盤は、全部の決まりを見ぬかないとまず咲きません。', '決まりは、どれもひとことで言えるものだけ。「1つ以上通る」のような、かくれた条件はありません。「赤い花の上では曲がる」なら、赤い花を通らない線でも守れたことになります。', '線には向きがあります。青い丸が始まり、点線の丸が終わりです。', '上の矢印や番号で、いつでも前後の盤へ行けます。咲かせた盤に戻って、ためし直すこともできます。すべての盤で全部の花を咲かせたら完成です。', 'ためした線は下に残ります。タップすると見直せます。何回ためしても、ミスにはなりません。', 'ヒントを使うと、決まりが1つずつ言葉で分かります。'];
