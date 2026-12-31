// いろ水路・穴あき水路・二重水路・水の立方体の画面
import { h, longPress, icon } from './dom.js';
import { rot, DX, DY } from '../gen/pipes.js';
import { flow, start, solved, slide, nb, FACES } from '../gen/net.js';
const SHAPE = { 1: '<circle r="9"/>', 2: '<path d="M0-11 11 9H-11Z"/>', 4: '<rect x="-8.500" y="-8.500" width="17" height="17"/>', 3: '<path d="M0-13 11 0 0 13-11 0Z"/>' };
const svg = (m, src, need, shaft) => {
  let s = ''; for (let k = 0; k < 4; k++) if (m >> k & 1) s += `M0 0L${DX[k] * 50} ${DY[k] * 50}`;
  const end = [1, 2, 4, 8].includes(m), pt = [0, 72, 144, 216, 288].map(a => `<circle cy="-18" r="13" transform="rotate(${a})"/>`).join('');
  return `<svg viewBox="-50 -50 100 100"><path class="wall" d="${s}"/><path class="water" d="${s}"/>${shaft ? '<circle class="shaft" r="35"/>' : ''}${src ? `<g class="srcc n${src}"><circle r="29"/><circle r="17" class="in"/>${SHAPE[src]}</g>` : end ? `<g class="budd n${need}"><circle r="21"/>${SHAPE[need] || ''}</g><g class="petal n${need}">${pt}<circle class="core" r="11"/>${SHAPE[need] || ''}</g>` : ''}</svg>`;
};
const mul = (A, B) => A.map((r, i) => r.map((_, j) => A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j]));
const RX = a => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]], RY = a => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
const css = v => [v[0], -v[1], v[2]], CF = FACES.map(([n, u, v]) => ({ n: css(n), u: css(u), v: css(v) }));
const faceOn = f => mul(RX(-0.42), mul(RY(-0.5), [CF[f].u, CF[f].v, CF[f].n])), FNAME = ['まえ', 'みぎ', 'うしろ', 'ひだり', 'うえ', 'した'];
export function mount(el, p, st, api) {
  const cube = p.type === 'cube', B = cube ? p.n * p.n : p.w * p.h, s = st || { ...start(p), pin: {}, rem: (p.seq || []).slice(), spun: 0 }, hist = [];
  let over = false, R = faceOn(0); const N = s.t.length, els = [], base = [], turn = [], hole = p.type === 'slide' ? h('div', { class: 'gap' }, [0, 1, 2, 3].map(d => h('i', { class: 'g' + d }))) : null;
  const boards = []; let root, box, chips = [];
  if (cube) {
    box = h('div', { class: 'cubebox' }, CF.map((F, f) => { const e = h('div', { class: 'face f' + f, style: `--w:${p.n};transform:matrix3d(${[...F.u, 0, ...F.v, 0, ...F.n, 0].map(v => v || 0).join()},0,0,0,1) translateZ(calc(var(--c)*${p.n / 2}))` }); boards.push(e); return e; }));
    root = h('div', { class: 'cubes', style: `--w:${p.n}` }, box);
    chips = FNAME.map((t, f) => h('button', { class: 'fchip f' + f, onclick() { R = faceOn(f); box.classList.add('ease'); pose(); s.spun++; api.sfx('tap'); api.change(); } }, t, h('small')));
    api.tools(h('div', { class: 'fchips' }, chips));
  } else {
    for (let l = 0; l < (p.type === 'deep' ? 2 : 1); l++) boards.push(h('div', { class: 'net l' + l, style: `--w:${p.w};--h:${p.h}` }));
    root = h('div', { class: 'nets ' + p.type }, boards.map((b, l) => p.type === 'deep' ? h('div', { class: 'story' }, h('b', { class: 'cap' }, l ? '下の段' : '上の段'), b) : b)); if (hole) boards[0].append(hole);
  }
  root.classList.toggle('plain', !p.rules.color); el.append(root);
  const srcOf = new Map(p.src.map(x => [x.i, x.c]));
  s.id.forEach((id, i) => { if (id < 0) return; base[id] = s.t[i]; turn[id] = 0; const c = i % B, sh = p.shaft?.indexOf(c) ?? -1; els[id] = h('div', { class: 'pt nt', 'data-i': id, html: svg(s.t[i], srcOf.get(i), p.need[id], sh >= 0) }); if (sh >= 0) els[id].append(h('b', { class: 'shn' }, '①②③④⑤⑥⑦'[sh])); if (p.twin?.[i]) els[id].append(h('b', { class: 'tw t' + p.twin[i] }, 'ABCDEFGH'[p.twin[i] - 1])); boards[Math.floor(i / B)].append(els[id]); });
  const pose = () => { box.style.transform = `matrix3d(${[0, 1, 2].map(j => [R[0][j], R[1][j], R[2][j], 0].map(v => +v.toFixed(5)).join()).join()},0,0,0,1)`; };
  const put = (e, i) => { const c = i % B; e.style.transform = `translate(calc(var(--c)*${c % p.w}),calc(var(--c)*${Math.floor(c / p.w)}))`; };
  const paint = () => {
    const m = flow(p, s.t); let good = 0, all = 0; const dry = new Array(6).fill(0);
    s.id.forEach((id, i) => {
      if (id < 0) { put(hole, i); [0, 1, 2, 3].forEach(d => { const r = nb(p, i, d); hole.children[d].hidden = !r || srcOf.has(r[0]); }); return; }
      const e = els[id], n = p.need[id], ok = m[i] && (!n || n === m[i]); all++; if (ok) good++; else dry[Math.floor(i / B)]++;
      while (rot(base[id], turn[id]) !== s.t[i]) turn[id]++;
      for (let c = 1; c < 8; c++) e.classList.toggle('w' + c, m[i] === c); e.classList.toggle('wet', !!m[i]); e.classList.toggle('ok', !!ok); e.classList.toggle('pin', !!s.pin[id]); e.firstChild.style.transform = `rotate(${turn[id] * 90}deg)`; if (!cube) put(e, i);
    });
    chips.forEach((c, f) => { c.lastChild.textContent = dry[f] ? `あと${dry[f]}` : '✓'; c.classList.toggle('done', !dry[f]); });
    api.info(p.rules.color ? `正しい水 ${good} / ${all} マス` : `${good} / ${all} マスに水`);
    if (!over && solved(p, s, m)) { over = true; api.win(); }
  };
  const mate = i => p.twin?.[i] ? p.twin.findIndex((t, j) => t === p.twin[i] && j !== i) : -1;
  const spin = (i, k) => { s.t[i] = rot(s.t[i], k + 4); turn[s.id[i]] += k; }, both = (i, k) => { spin(i, k); const j = mate(i); if (j >= 0) spin(j, k); };
  const shove = i => { const o = s.id.indexOf(-1); if (!slide(p, s, i)) return -1; if (s.rem[0] === i) s.rem.shift(); else s.rem.unshift(o); return o; };
  const doSlide = i => { const o = shove(i); if (o < 0) return false; hist.push(['s', o]); return true; };
  // i のタイルを d の向きへ。同じ列なら間のタイルもまとめて動く
  const swipe = (i, d) => { const o = s.id.indexOf(-1), line = []; for (let c = i; c !== o;) { line.push(c); const r = nb(p, c, d); if (!r) { api.sfx('no'); return; } c = r[0]; } if (line.some(c => srcOf.has(c))) { api.sfx('no'); api.toast('みなもとのタイルは動かせません'); return; } while (line.length) doSlide(line.pop()); api.sfx('mark'); api.buzz(8); paint(); api.change(); };
  const posOf = e => e ? s.id.indexOf(+e.dataset.i) : -1; let dn = null;
  const hold = longPress(() => { const i = dn?.i ?? -1; if (i < 0) return; const id = s.id[i]; if (s.pin[id] !== 2) { s.pin[id] = s.pin[id] ? 0 : 1; api.buzz(15); api.sfx('mark'); dn = null; paint(); api.change(); } });
  root.addEventListener('pointerdown', e => { if (over || (dn && e.pointerId !== dn.id)) return; box?.classList.remove('ease'); dn = { id: e.pointerId, i: posOf(e.target.closest('.pt')), x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, gap: !!e.target.closest('.gap'), mv: false }; if (dn.i >= 0) hold.start(); });
  const move = e => {
    if (!dn || e.pointerId !== dn.id) return; const dx = e.clientX - dn.x, dy = e.clientY - dn.y, c = root.querySelector('.pt').offsetWidth;
    if (!dn.mv && Math.hypot(dx, dy) > (cube ? 9 : c * 0.3)) { dn.mv = true; hold.stop(); if (p.type === 'slide' && dn.i >= 0) swipe(dn.i, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0); }
    if (cube && dn.mv) { R = mul(RX(-(e.clientY - dn.ly) * 0.0095), mul(RY((e.clientX - dn.lx) * 0.0095), R)); pose(); } dn.lx = e.clientX; dn.ly = e.clientY;
  };
  const up = e => {
    if (!dn || e.pointerId !== dn.id) return; hold.stop(); const q = dn; dn = null; if (q.mv) { if (cube) { s.spun++; api.change(); } return; }
    if (q.gap) { const r = hole.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, d = Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0, t = nb(p, s.id.indexOf(-1), d); if (t) swipe(t[0], (d + 2) & 3); return; }
    if (q.i < 0) return; const j = mate(q.i); if (s.pin[s.id[q.i]] || (j >= 0 && s.pin[s.id[j]])) { api.sfx('no'); return; } both(q.i, 1); hist.push(['r', q.i]); api.sfx('tap'); api.buzz(6); paint(); api.change();
  };
  const cancel = () => { hold.stop(); dn = null; };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', cancel); if (cube) pose(); paint();
  const right = i => { const id = s.id[i]; return id < 0 || s.t[i] === p.sol[id]; };
  return {
    state: () => s, destroy() { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); },
    undo() { const a = hist.pop(); if (!a) return false; if (a[0] === 'r') both(a[1], -1); else shove(a[1]); paint(); },
    restart() { const o = start(p); s.t = o.t; s.id = o.id; s.pin = {}; s.rem = (p.seq || []).slice(); hist.length = 0; paint(); },
    hint() {
      const m = flow(p, s.t), i = [...s.t.keys()].filter(c => !right(c)).sort((a, b) => !!m[b] - !!m[a])[0];
      if (i != null) { const j = mate(i); let k = 0; while (k < 4 && !(rot(s.t[i], k) === p.sol[s.id[i]] && (j < 0 || rot(s.t[j], k) === p.sol[s.id[j]]))) k++; both(i, k); s.pin[s.id[i]] = 2; if (j >= 0) s.pin[s.id[j]] = 2; hist.length = 0; const e = els[s.id[i]]; e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash'); if (cube) { R = faceOn(Math.floor(i / B)); box.classList.add('ease'); pose(); } paint(); return '正しい向きに固定しました'; }
      if (!s.rem.length) return false; for (let k = 0; k < 4 && s.rem.length && !over; k++) { doSlide(s.rem[0]); paint(); } return s.rem.length ? `向きは全部そろっています。タイルを正しい順に動かしました（道のりはあと${s.rem.length}手）` : 'タイルを正しい場所へ動かしました';
    },
    solve() { while (s.rem.length) shove(s.rem[0]); s.id.forEach((id, i) => { if (id >= 0) s.t[i] = p.sol[id]; }); paint(); },
  };
}
export const cap = p => p.type === 'cube' ? 112 : 76;
export function size(p, W, H) {
  if (p.type === 'cube') return [p.n * 1.62, p.n * 1.62]; if (p.type !== 'deep') return [p.w, p.h];
  const v = [p.w, p.h * 2 + 1.5, 'v'], a = [p.w * 2 + 0.5, p.h + 0.8, 'h']; return Math.min(W / v[0], H / v[1]) >= Math.min(W / a[0], H / a[1]) ? v : a;
}
export const help = p => [
  ...({ hue: ['タップでタイルが回ります。すべてのマスに水を届けたら完成。'], slide: ['タップでタイルが回ります。すべてのタイルに水を届けたら完成。', '穴のとなりのタイルは、穴のほうへスワイプすると滑ります。離れた場所からスワイプすると、まとめて動きます。穴の中の矢印をタップしても動きます。', 'みなもと（丸い水源）は動かせません。'], deep: ['上の段と下の段、2枚の水路を同時に完成させます。', '点線の輪のある「たて穴」は、上下の同じ番号とつながっています。水はそこを通って、もう一方の段へ流れます。'], cube: ['なぞると立方体が回り、タップでタイルが回ります。6つの面すべてに水を届けたら完成。', '水は、辺をこえてとなりの面へ流れます。', '下のボタンで、その面を正面に向けられます。数字は、まだ水が届いていないマスの数。'] })[p.type],
  ...(p.rules.color ? ['色のついたつぼみは、同じ色の水だけで咲きます（赤●・青▲・黄■）。ちがう色の水がまざると咲きません。'] : []), ...(p.rules.mix ? ['紫◆のつぼみは、赤と青の水を合流させると咲きます。'] : []), ...(p.rules.axis ? ['同じ文字のタイルは、上下の段でいっしょに回ります。'] : []), '長押しすると、向きを固定できます。'];
