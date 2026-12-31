import { h } from './dom.js';
import { test, text } from '../gen/secret.js';
const PIC = { 1: '<g fill="#e5566b">' + [0, 72, 144, 216, 288].map(a => `<circle cy="-15" r="11" transform="rotate(${a})"/>`).join('') + '</g><circle r="9" fill="#ffd54d"/>', 2: '<path d="M-24 18-27-2-12-20 8-23 25-6 24 18Z" fill="#7d8894"/><path d="M-12-20 8-23 12-8-9-3Z" fill="#a9b3bd"/>', 3: '<path d="M0-28 8-9 28-8 13 5 18 25 0 14-18 25-13 5-28-8-8-9Z" fill="#f2b21a" stroke="#b57b00" stroke-width="3" stroke-linejoin="round"/>' };
const pt = (b, c) => [c % b.w * 100 + 50, Math.floor(c / b.w) * 100 + 50];
function draw(b, P, cls = '', ghost) { // 盤と線
  const line = q => 'M' + q.map(c => pt(b, c).join(' ')).join('L');
  return `<svg class="${cls}" viewBox="0 0 ${b.w * 100} ${b.h * 100}">${b.g.map((v, i) => { const [x, y] = pt(b, i); return `<rect x="${x - 47}" y="${y - 47}" width="94" height="94" rx="16" class="sq"/>`; }).join('')}${ghost?.length ? `<path d="${line(ghost)}" class="gh"/>` : ''}${P?.length ? `<path d="${line(P)}" class="ln"/><circle cx="${pt(b, P[0])[0]}" cy="${pt(b, P[0])[1]}" r="33" class="st"/>` : ''}${b.g.map((v, i) => v ? `<g transform="translate(${pt(b, i)})">${PIC[v]}</g>` : '').join('')}${P?.length > 1 ? (() => { const [x, y] = pt(b, P.at(-1)), [a, c] = pt(b, P.at(-2)), r = Math.atan2(y - c, x - a) * 180 / Math.PI; return `<circle cx="${x}" cy="${y}" r="36" class="en"/><path d="M-15-24 24 0-15 24Z" class="hd" transform="translate(${(x + a) / 2} ${(y + c) / 2}) rotate(${r})"/>`; })() : ''}</svg>`;
}
const FL = '<svg viewBox="-30 -30 60 60"><g class="bl">' + [0, 60, 120, 180, 240, 300].map(a => `<ellipse cy="-15" rx="8.500" ry="12" transform="rotate(${a})"/>`).join('') + '<circle r="8" class="c"/></g><path class="bd" d="M0-20C14-6 14 12 0 18-14 12-14-6 0-20Z"/></svg>';
export function mount(el, p, st, api) {
  const s = st || { k: 0, tries: [], show: p.rules.map(() => false), ghost: 0, miss: 0 }; let P = [], over = false, wait = 0, res = null, view = null;
  const marks = h('div', { class: 'secs' }, p.rules.map((r, i) => h('div', { class: 'sec1' }, h('i', { html: FL }), h('span')))), main = h('div', { class: 'smain' }), log = h('div', { class: 'slog' }), dots = h('div', { class: 'sdots' }, p.boards.map(() => h('i')));
  const samp = h('div', { class: 'samp' }, h('b', {}, '正解の見本'), h('div', { html: draw(p.sample, p.sample.sol, 'mini') }));
  el.append(h('div', { class: 'secret' }, h('div', { class: 'stop' }, samp, h('div', { class: 'sr' }, dots, marks)), main, log));
  const B = () => p.boards[Math.min(s.k, p.boards.length - 1)];
  const paint = () => {
    const b = B(), t = view != null ? s.tries[view] : null, on = t && t.k === s.k ? t.P : P, r = t ? t.r : res; main.style.cssText = `--w:${b.w};--h:${b.h}`; main.innerHTML = draw(b, on, '', s.ghost ? b.sol.slice(0, s.ghost > 1 ? 99 : Math.ceil(b.sol.length / 2)) : null);
    [...marks.children].forEach((e, i) => { e.className = 'sec1' + (r ? r[i] ? ' ok' : ' ng' : ''); e.lastChild.textContent = s.show[i] || over ? text(p.rules[i]) : `ひみつ${i + 1}`; }); marks.classList.toggle('told', s.show.some(Boolean) || over);
    [...dots.children].forEach((e, i) => { e.className = i < s.k || over ? 'on' : i === s.k ? 'now' : ''; });
    log.replaceChildren(...(s.tries.length ? s.tries.map((t, i) => h('button', { class: view === i ? 'on' : '', 'aria-label': 'ためした線', onclick() { view = view === i ? null : i; api.sfx('tap'); paint(); if (view != null && t.k !== s.k) { main.innerHTML = draw(p.boards[t.k], t.P); main.style.cssText = `--w:${p.boards[t.k].w};--h:${p.boards[t.k].h}`; } } }, h('span', { html: draw(p.boards[t.k], t.P, 'mini') }), h('em', {}, t.r.map(v => h('i', { class: v ? 'ok' : '' }))))).reverse() : [h('p', {}, 'ためした線は、ここに並びます')]));
    api.info(`${Math.min(s.k + 1, p.boards.length)} / ${p.boards.length} 枚目`);
  };
  const judge = () => {
    if (P.length < 2) { P = []; return paint(); } const b = B(); res = p.rules.map(r => test(r, b, P)); s.tries.push({ k: s.k, P: P.slice(), r: res }); if (s.tries.length > 30) s.tries.shift();
    if (res.every(Boolean)) { api.sfx('jar'); api.buzz([15, 30, 15]); s.ghost = 0; if (s.k === p.boards.length - 1) { over = true; paint(); return api.win(); } wait = setTimeout(() => { wait = 0; s.k++; P = []; res = null; paint(); api.sfx('hint'); api.toast('決まりは同じ。盤だけが変わるよ', 1800); api.change(); }, 850); } else { api.sfx('no'); s.miss++; } paint(); api.change();
  };
  let on = false; const at = e => { const r = main.getBoundingClientRect(), b = B(), x = Math.floor((e.clientX - r.left) / r.width * b.w), y = Math.floor((e.clientY - r.top) / r.height * b.h); return x < 0 || y < 0 || x >= b.w || y >= b.h ? -1 : y * b.w + x; };
  const to = c => { const b = B(); for (let g = 0; g < 9; g++) { const l = P.at(-1); if (l === c) return; const dx = c % b.w - l % b.w, dy = Math.floor(c / b.w) - Math.floor(l / b.w), n = l + (Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * b.w); if (P.length > 1 && P.at(-2) === n) P.pop(); else if (P.includes(n)) return; else P.push(n); api.sfx('mark'); } };
  main.addEventListener('pointerdown', e => { if (over || wait) return; const c = at(e); if (c < 0) return; try { main.setPointerCapture(e.pointerId); } catch {} on = true; if (view != null) { view = null; P = []; } if (!(P.length > 1 && P.at(-1) === c)) P = [c]; res = null; paint(); });
  main.addEventListener('pointermove', e => { if (!on) return; const c = at(e); if (c >= 0 && c !== P.at(-1)) { to(c); paint(); } }); main.addEventListener('pointerup', () => { if (on) { on = false; judge(); } }); main.addEventListener('pointercancel', () => { on = false; P = []; paint(); }); paint();
  return {
    state: () => s, destroy() { clearTimeout(wait); }, undo() { if (wait || !P.length) return false; P = []; res = null; view = null; paint(); }, restart() { clearTimeout(wait); wait = 0; s.k = 0; s.tries = []; s.ghost = 0; P = []; res = null; view = null; paint(); },
    hint() { if (wait) return false; const i = s.show.findIndex(v => !v); if (i >= 0) { s.show[i] = true; paint(); return `ひみつ${i + 1}は「${text(p.rules[i])}」`; } s.ghost = Math.min(2, s.ghost + 1); paint(); return s.ghost > 1 ? '答えの線をうすく出しました' : '答えの線を半分だけ、うすく出しました'; },
    after: () => h('div', { class: 'told2' }, h('b', {}, 'ひみつの決まりは…'), p.rules.map(r => h('p', {}, text(r)))),
    solve() { clearTimeout(wait); wait = 0; s.k = p.boards.length - 1; P = B().sol.slice(); judge(); },
  };
}
export function size(p, W, H) { const m = Math.max(...p.boards.map(b => b.h)), c = Math.max(20, (H - 24 - 196) / m); return [Math.max(...p.boards.map(b => b.w)) + 0.2, (H - 24) / c]; }
export const help = () => ['盤をなぞって、1本の線を引きます。守るべき「ひみつの決まり」は、教えてもらえません。', '指をはなすと、決まりの数だけある花のうち、守れたものが咲きます。どこを変えたら花が変わるかを見くらべて、決まりを見ぬきましょう。', '左上は正解の見本。線には向きがあり、青い丸が始まり、点線の丸が終わりです。', '花が全部咲いたら、同じ決まりのまま、つぎの盤へ。全部の盤で咲かせたら完成です。', 'ためした線は下に残ります。タップすると見直せます。何回ためしても、ミスにはなりません。', 'ヒントを使うと、決まりが1つずつ言葉で分かります。'];
