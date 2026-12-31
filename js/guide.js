// 案内役「ぽた」
import { h, $ } from './ui/dom.js';
export function pota(mood = 'smile') {
  const eye = { smile: '<circle cx="-13" cy="8" r="4.500"/><circle cx="13" cy="8" r="4.500"/>', joy: '<path d="M-19 9q6-8 12 0M7 9q6-8 12 0" fill="none" stroke="#1f3f38" stroke-width="4" stroke-linecap="round"/>', think: '<circle cx="-11" cy="5" r="4.500"/><circle cx="15" cy="5" r="4.500"/>', oops: '<path d="m-18 4 9 8m0-8-9 8M9 4l9 8m0-8-9 8" stroke="#1f3f38" stroke-width="3.500" stroke-linecap="round"/>' }[mood], mouth = { smile: 'M-5 17q5 5 10 0', joy: 'M-7 16q7 11 14 0Z', think: 'M-3 19h7', oops: 'M-5 21q5-5 10 0' }[mood];
  return `<svg viewBox="-50 -62 100 112" class="pota" aria-hidden="true"><path d="M0-34V-46" stroke="#4d8a35" stroke-width="4" stroke-linecap="round"/><path d="M0-45C-17-43-23-51-23-60-9-60 0-56 0-45Z" fill="#62a93f"/><path d="M0-45C0-55 8-60 21-58 21-49 14-43 0-45Z" fill="#85c65b"/><path d="M0-38C-15-20-36-4-36 15a36 33 0 0 0 72 0C36-4 15-20 0-38Z" fill="#8fd6ee"/><path d="M-25 10c0-8 5-15 11-21" stroke="#e4f8ff" stroke-width="5" stroke-linecap="round" fill="none"/><g fill="#1f3f38">${eye}</g><path d="${mouth}" fill="${mood === 'joy' ? '#e8705f' : 'none'}" stroke="#1f3f38" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><g fill="#f79aa0" opacity=".75"><circle cx="-23" cy="17" r="5"/><circle cx="23" cy="17" r="5"/></g></svg>`;
}
let cur = null;
export const talking = () => !!cur;
export function hush() { cur?.(); }
// 文を1つずつ話す。line = '文' か {t, m:表情, at:要素を指すセレクタ, pick:[[ラベル,値]]}
export function talk(lines) {
  hush(); return new Promise(done => {
    let i = 0, ans = null; const face = h('div', { class: 'gf' }), txt = h('p'), more = h('div', { class: 'gm' }), box = h('div', { class: 'gb', role: 'dialog', 'aria-live': 'polite' }, face, h('div', { class: 'gt' }, h('b', {}, 'ぽた'), txt, more)), hole = h('div', { class: 'hole' }), root = h('div', { class: 'guide' }, hole, box);
    let at = null; const place = () => { const r = at?.getBoundingClientRect(); if (!r) { box.classList.remove('up'); return; } hole.style.cssText = `left:${r.left - 7}px;top:${r.top - 7}px;width:${r.width + 14}px;height:${r.height + 14}px`; box.classList.toggle('up', r.top + r.height / 2 > innerHeight * 0.5); }, follow = setInterval(place, 120); // 開く途中の画面にも枠が付いていく
    const end = () => { if (cur !== end) return; cur = null; clearInterval(follow); removeEventListener('resize', show); root.remove(); done(ans); };
    const show = () => { const l = typeof lines[i] === 'string' ? { t: lines[i] } : lines[i]; face.innerHTML = pota(l.m || 'smile'); txt.textContent = l.t; const e = l.at && $(l.at); at = e; e?.scrollIntoView({ block: 'nearest' }); place(); hole.classList.toggle('on', !!e); more.replaceChildren(...(l.pick ? l.pick.map(([t, v]) => h('button', { class: 'btn sec', onclick: ev => { ev.stopPropagation(); ans = v; step(); } }, t)) : [h('button', { class: 'nx' }, i < lines.length - 1 ? 'つぎへ' : 'わかった')])); root.dataset.pick = l.pick ? 1 : ''; };
    const step = () => { if (++i >= lines.length) end(); else show(); }; root.addEventListener('click', () => { if (!root.dataset.pick) step(); }); cur = end; $('#app').append(root); addEventListener('resize', show); show();
  });
}
