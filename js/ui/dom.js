// 長押し。処理が詰まった直後に、届くのが遅れた「指を離した」を待ってから確定する
export function longPress(f, ms = 430) { let t = 0; return { start() { clearTimeout(t); t = setTimeout(() => { t = setTimeout(f, 60); }, ms); }, stop() { clearTimeout(t); } }; }
export const $ = s => document.querySelector(s);
export function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in attrs) { const v = attrs[k]; if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c); return e;
}
const P = {
  w: '<path d="M12 2.5C8 8 5.5 11.2 5.5 14.8a6.5 6.5 0 0 0 13 0C18.5 11.2 16 8 12 2.5Z" fill="#35a5d3"/><path d="M9 14.5c0 2 1.2 3.4 3 3.7" stroke="#d3f1fc" stroke-width="1.7" fill="none" stroke-linecap="round"/>',
  s: '<path d="M12 21v-9" stroke="#4d8a35" stroke-width="2.2" stroke-linecap="round"/><path d="M12 13C5.500 13 3.500 9 3.500 4.500 9 4.500 12 7 12 13Z" fill="#62a93f"/><path d="M12 11c0-5 3-7.500 8.500-7.500C20.500 8.500 18 11 12 11Z" fill="#85c65b"/>',
  l: '<circle cx="12" cy="12" r="5.200" fill="#f6b526"/><g stroke="#f6b526" stroke-width="2.200" stroke-linecap="round"><path d="M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300 19 19M19 5l-1.700 1.700M6.700 17.300 5 19"/></g>',
  n: '<path d="M7 3h10M7 21h10" stroke="#8a5a3a" stroke-width="2.200" stroke-linecap="round"/><path d="M8 4c0 5 3 5.500 3 8s-3 3-3 8h8c0-5-3-5.500-3-8s3-3 3-8Z" fill="#fff3e0" stroke="#8a5a3a" stroke-width="1.400"/><path d="M9 19.300c.3-3 2-3.300 3-5 1 1.700 2.700 2 3 5ZM9.700 8h4.600L12 11Z" fill="#dc8f4e"/>',
  x: '<path d="M12 2.500 14.700 9l7 .5-5.400 4.500L18 21l-6-3.800L6 21l1.700-7L2.300 9.500l7-.5Z" fill="#9a78e4"/><path d="M12 6.500 13.200 10" stroke="#e9deff" stroke-width="1.500" stroke-linecap="round"/>',
  puzzle: '<path d="M4 8h4.500a2.300 2.300 0 1 1 4.500 0H18v4.500a2.300 2.300 0 1 1 0 4.500V21H4Z" fill="currentColor"/>',
  decor: '<path d="M12 21v-8M8 21h8" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/><circle cx="12" cy="8" r="5.500" fill="currentColor"/>',
  book: '<path d="M4 5c3-1.300 5.500-1.300 8 .5 2.500-1.800 5-1.800 8-.5v13.500c-3-1.300-5.500-1.300-8 .5-2.500-1.800-5-1.800-8-.5Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 5.500V19" stroke="currentColor" stroke-width="2"/>',
  gear: '<path d="M4 7h9M18.500 7H20M4 17h1.500M11 17h9" stroke="currentColor" stroke-width="2.300" stroke-linecap="round"/><circle cx="15.700" cy="7" r="2.600" fill="none" stroke="currentColor" stroke-width="2.200"/><circle cx="8.300" cy="17" r="2.600" fill="none" stroke="currentColor" stroke-width="2.200"/>',
  back: '<path d="M14.500 5 8 12l6.500 7" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>',
  undo: '<path d="M8 5 4 9l4 4M4.500 9H14a5.500 5.500 0 0 1 0 11h-3" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>',
  redo: '<path d="M19 12a7 7 0 1 1-2.300-5.200M19 3.500V8h-4.500" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>',
  bulb: '<path d="M9 17.500h6M10 20.500h4M8.500 15C6.500 13.500 5.500 11.700 5.500 9.500a6.500 6.500 0 0 1 13 0c0 2.200-1 4-3 5.500Z" fill="none" stroke="currentColor" stroke-width="2.100" stroke-linecap="round" stroke-linejoin="round"/>',
  skip: '<path d="m5 5 7 7-7 7M13 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round"/>',
  close: '<path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/>',
  help: '<path d="M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400" fill="none" stroke="currentColor" stroke-width="2.300" stroke-linecap="round"/><circle cx="12" cy="18" r="1.400" fill="currentColor"/>',
  cam: '<path d="M4 8h3l1.500-2.500h7L17 8h3v11H4Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.200" fill="none" stroke="currentColor" stroke-width="2"/>',
  day: '<circle cx="12" cy="12" r="4.500" fill="currentColor"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M18.700 5.300 17 7M7 17l-1.700 1.700" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  night: '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10Z" fill="currentColor"/>',
  dusk: '<path d="M6 16a6 6 0 0 1 12 0Z" fill="currentColor"/><path d="M2.500 16h19M6 20h12M12 4v3M4.500 8l2 2M19.500 8l-2 2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  auto: '<circle cx="12" cy="12" r="8.500" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v5l3.500 2" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>',
};
export const icon = (k, cls = '') => h('span', { class: 'ic ' + cls, 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24">${P[k]}</svg>` });

// 上下左右のボタン
export function dpad(go) {
  return h('div', { class: 'pad' }, [['上', 0], ['左', 3], ['下', 2], ['右', 1]].map(([t, d]) => h('button', { class: 'd' + d, 'aria-label': t, onpointerdown: e => { e.preventDefault(); go(d); }, onclick: e => { if (!e.detail) go(d); } }, icon('back'))));
}
// 盤面のスワイプと矢印キー。more なら、なぞり続けて何歩も進める。返り値で後片付け
export function swipe(bd, go, more = false) {
  let sw = null; bd.addEventListener('pointerdown', e => { sw = [e.clientX, e.clientY]; try { bd.setPointerCapture(e.pointerId); } catch {} }); bd.addEventListener('pointermove', e => { if (!sw) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1]; if (Math.max(Math.abs(dx), Math.abs(dy)) < 27) return; sw = more ? [e.clientX, e.clientY] : null; go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0); }); for (const t of ['pointerup', 'pointercancel']) bd.addEventListener(t, () => { sw = null; });
  const key = e => { const d = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(e.key); if (d >= 0) { e.preventDefault(); go(d); } }; addEventListener('keydown', key); return () => removeEventListener('keydown', key);
}
