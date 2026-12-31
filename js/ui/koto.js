import { h, icon } from './dom.js';
import { pota } from '../guide.js';
import { KIND, PROP, start, move, rulesOf, solve } from '../gen/koto.js';
const PIC = {
  h: '<svg viewBox="0 0 40 40"><rect x="2" y="6" width="36" height="32" rx="9" fill="#3f8a4a"/><circle cx="11" cy="13" r="8" fill="#58a85a"/><circle cx="24" cy="11" r="9" fill="#66b765"/><circle cx="31" cy="20" r="7" fill="#58a85a"/><circle cx="14" cy="25" r="7" fill="#4d9b53"/></svg>',
  r: '<svg viewBox="0 0 40 40"><path d="M5 32 3 21 11 8l14-3 11 12 1 13-7 6H11Z" fill="#8d938f"/><path d="M11 8 25 5l3 9-13 5Z" fill="#b4bab4"/></svg>',
  p: '<svg viewBox="0 0 40 40"><rect x="1" y="1" width="38" height="38" rx="10" fill="#4aaed6"/><path d="M8 15q5-4 10 0t10 0M12 26q5-4 10 0t10 0" stroke="#c9eefb" stroke-width="2.500" fill="none" stroke-linecap="round"/></svg>',
  f: '<svg viewBox="-20 -20 40 40"><path d="M0 18V2" stroke="#4c8a3a" stroke-width="3"/><g fill="#f47f92">' + [0, 72, 144, 216, 288].map(a => `<circle cy="-12" r="6.500" transform="rotate(${a} 0 -4)"/>`).join('') + '</g><circle cy="-4" r="4.500" fill="#ffd54d"/></svg>',
};
export function mount(el, p, st, api) {
  const L = p, id = s => { [...s.obj, ...s.tag].forEach((o, i) => { o[2] ??= i; }); return s; }; let s = id(st || start(L)), over = false, ani = 0; const hist = [], els = new Map();
  const chips = h('div', { class: 'laws' }), board = h('div', { class: 'koto', style: `--w:${L.w};--h:${L.h}` }), pos = (e, c) => { e.style.transform = `translate(calc(var(--c)*${c % L.w}),calc(var(--c)*${Math.floor(c / L.w)}))`; };
  for (const [k, c] of L.sign) { const e = h('div', { class: 'ks sign p' + k }, h('span', {}, 'は'), PROP[k]); pos(e, c); board.append(e); }
  const me = h('div', { class: 'ks me', html: pota('smile') }); board.append(me); el.append(h('div', { class: 'kwrap' }, chips, board));
  const paint = () => {
    const R = rulesOf(L, s), live = new Set(), on = new Set(L.sign.map(x => x[1])); for (const [t, list] of [['obj', s.obj], ['tag', s.tag]]) for (const o of list) { const k = t + o[2]; live.add(k); let e = els.get(k); if (!e) { e = t === 'obj' ? h('div', { class: 'ks ob', html: PIC[o[0]] }) : h('div', { class: 'ks tag' }, h('i', { html: PIC[o[0]] }), KIND[o[0]]); els.set(k, e); board.append(e); } e.hidden = false; pos(e, o[1]); if (t === 'tag') e.classList.toggle('on', on.has(o[1] + 1) && (o[1] + 1) % L.w !== 0); else { e.classList.toggle('solid', !!R[o[0]]?.match(/[SP]/)); e.classList.toggle('goal', !!R[o[0]]?.includes('G')); e.classList.toggle('haz', !!R[o[0]]?.match(/[XK]/)); e.classList.toggle('you', !!R[o[0]]?.includes('Y')); } }
    for (const [k, e] of els) if (!live.has(k)) e.hidden = true; pos(me, s.me); me.innerHTML = pota(s.dead ? 'oops' : over ? 'joy' : 'smile'); me.classList.toggle('dead', !!s.dead);
    const l = Object.entries(R).flatMap(([k, v]) => [...new Set(v)].map(q => `${KIND[k]}は${PROP[q]}`)); chips.replaceChildren(...(l.length ? l.map(t => h('span', {}, t)) : [h('span', { class: 'none' }, 'いま効いている決まりはありません')])); api.info(`${hist.length}手`);
  };
  const go = (d, auto) => { if (over || (ani && !auto)) return false; if (s.dead) { api.toast('「もどす」でやり直せます'); return false; } const n = move(L, s, d); if (!n) { api.sfx('no'); return false; } const a = JSON.stringify(rulesOf(L, s)); hist.push(s); s = n; const b = JSON.stringify(rulesOf(L, s)); api.sfx(a !== b ? 'hint' : 'mark'); api.buzz(5); if (s.win) { over = true; paint(); api.win(); return true; } paint(); if (s.dead) { api.sfx('no'); api.toast('ぽたが動けなくなりました。「もどす」でやり直せます'); } api.change(); return true; };
  let sw = null; board.addEventListener('pointerdown', e => { sw = [e.clientX, e.clientY]; try { board.setPointerCapture(e.pointerId); } catch {} }); board.addEventListener('pointermove', e => { if (!sw) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1]; if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return; sw = [e.clientX, e.clientY]; go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0); }); board.addEventListener('pointerup', () => { sw = null; }); board.addEventListener('pointercancel', () => { sw = null; });
  const key = e => { const d = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(e.key); if (d >= 0) { e.preventDefault(); go(d); } }; addEventListener('keydown', key);
  api.tools(h('div', { class: 'pad' }, [['上', 0], ['左', 3], ['下', 2], ['右', 1]].map(([t, d]) => h('button', { class: 'd' + d, 'aria-label': t, onpointerdown: e => { e.preventDefault(); go(d); }, onclick: e => { if (!e.detail) go(d); } }, icon('back'))))); paint();
  return { state: () => s, destroy() { removeEventListener('keydown', key); clearInterval(ani); }, undo() { if (ani || !hist.length) return false; s = hist.pop(); over = false; paint(); }, restart() { if (ani) return; if (hist.length) hist.push(s); s = id(start(L)); paint(); },
    hint() { if (ani) return false; let r = s.dead ? null : solve(L, s, 25000), msg = '次に何かを動かすところまで進めます'; if (!r) { hist.push(s); s = id(start(L)); paint(); r = solve(L, s, 60000); msg = 'ここからは難しいので、最初から進め直します'; } if (!r) return false; const q = r.path.slice(); ani = setInterval(() => { const b = JSON.stringify([s.obj, s.tag]); go(q.shift(), true); if (!q.length || over || JSON.stringify([s.obj, s.tag]) !== b) { clearInterval(ani); ani = 0; } }, 170); return msg; },
    solve() { const r = solve(L, s, 90000); for (const d of r.path) go(d, true); }, go };
}
export const size = p => [p.w, p.h + 1.3];
export const help = () => ['「ゴール」になっている物に、ぽたがさわれば完成。はじめは花がゴールとは限りません。', '名札（生垣・岩・池・花）を、立て札のすぐ左に押しこむと「生垣はとまる」のような決まりになります。どけると決まりは消えます。', '何の決まりもない物は、すり抜けられます。', 'とまる＝通れない／押せる＝押して動かせる／しずむ＝入った物ごと消える／あぶない＝さわると動けなくなる／わたし＝ぽたと同時に動く', '下の矢印か、盤面をなぞって動きます。「もどす」は何度でも。'];
