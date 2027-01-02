import { h, dpad, swipe } from './dom.js';
import { pota } from '../guide.js';
import { MAPS, move, won, solve } from '../gen/moons.js';
const BUSH = '<svg viewBox="0 0 40 40"><rect x="2" y="6" width="36" height="32" rx="9" fill="#3f7a4a"/><circle cx="11" cy="13" r="8" fill="#58a05a"/><circle cx="24" cy="11" r="9" fill="#66ad65"/><circle cx="31" cy="20" r="7" fill="#58a05a"/><circle cx="14" cy="25" r="7" fill="#4d9353"/></svg>';
const HOME = '<svg viewBox="0 0 40 40"><path d="M7 19v16h26V19" fill="#fff6e0"/><path d="M3 21 20 5l17 16Z" fill="#e2603a"/><path d="M15 35V25a5 5 0 0 1 10 0v10Z" fill="#8a5230"/></svg>';
const NAME = { same: 'そのまま動く', lr: '左右がはんたい', ud: '上下がはんたい', turn: '右に90°ずれる', back: 'ぜんぶはんたい' }, CLR = ['#7d58d0', '#c2541b', '#0f7a78'];
const ARW = q => `<path d="M0-5V5M-4-1 0-5 4-1" transform="rotate(${q * 90})" stroke="currentColor" stroke-width="2.400" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
// 上・右・下・左を押したとき、この世界でどちらへ動くか
const rose = m => `<svg viewBox="-24 -24 48 48">${[[0, -14], [14, 0], [0, 14], [-14, 0]].map(([x, y], d) => `<g transform="translate(${x} ${y})">${ARW(MAPS[m][d])}</g>`).join('')}</svg>`;
export function mount(el, p, st, api) {
  const s = st || { pos: p.worlds.map(w => w.start), n: 0 }, hist = [], K = p.worlds.length; let over = false, busy = 0; const left = () => p.limit ? p.limit - s.n : Infinity; // 前の版の問題には制限がない
  const put = (e, c) => { e.style.transform = `translate(calc(var(--c)*${c % p.w}),calc(var(--c)*${Math.floor(c / p.w)}))`; return e; }, me = [], doors = [];
  el.append(h('div', { class: 'moons' }, p.worlds.map((W, k) => {
    const b = h('div', { class: 'mw m' + k, style: `--w:${p.w};--h:${p.h}` }), add = (list, cls, html, st2 = '') => list.map(c => { const e = put(h('div', { class: 'ks ' + cls, html, style: st2 }), c); b.append(e); return e; });
    add(W.ice, 'ice', ''); add(W.pit, 'pit', ''); add(W.btn, 'plate', '<i></i>', `color:${CLR[(k + 1) % K]}`); doors[k] = add(W.door, 'door', '<i></i>', `color:${CLR[k]}`); add(W.wall, 'bush', BUSH); add([W.goal], 'home', HOME); me[k] = put(h('div', { class: 'ks me', html: pota('smile') }), s.pos[k]); b.append(me[k]);
    return h('div', { class: 'story' }, h('b', { class: 'cap c' + k }, h('span', { class: 'rose', html: rose(W.map) }), NAME[W.map]), b);
  })));
  const paint = dead => {
    s.pos.forEach((c, k) => { put(me[k], c); const at = c === p.worlds[k].goal; me[k].classList.toggle('in', at); me[k].innerHTML = pota(dead ? 'oops' : at ? 'joy' : 'smile'); });
    p.worlds.forEach((W, k) => { const open = p.worlds[(k + K - 1) % K].btn.includes(s.pos[(k + K - 1) % K]); doors[k].forEach(e => e.classList.toggle('open', open)); }); api.info(p.limit ? `あと${left()}手` : `${s.n}手`);
    if (!over && won(p, s.pos)) { over = true; api.win(); }
  };
  const go = d => {
    if (over || busy) return false; if (left() <= 0) { api.sfx('no'); api.toast('もう手数がありません。「もどす」か「最初から」でやり直せるよ'); return false; } const m = move(p, s.pos, d); if (!m) { api.sfx('no'); return false; }
    if (m.dead) { const o = s.pos; s.pos = m.pos; paint(true); api.sfx('no'); api.buzz([30, 30, 30]); api.toast('穴に落ちちゃう！ ひとつ前にもどすね'); busy = setTimeout(() => { busy = 0; s.pos = o; paint(); }, 520); return false; }
    hist.push([s.pos, s.n]); s.pos = m.pos; s.n++; api.sfx('mark'); api.buzz(5); paint(); if (!over && left() <= 0) api.toast('手数がなくなりました。「もどす」でやり直せます'); api.change(); return true;
  };
  const off = swipe(el.firstChild, d => go(d)); api.tools(dpad(d => go(d))); paint();
  return {
    state: () => s, go, destroy() { off(); clearTimeout(busy); },
    undo() { if (busy || !hist.length) return false; [s.pos, s.n] = hist.pop(); paint(); }, restart() { if (busy) return; hist.push([s.pos, s.n]); s.pos = p.worlds.map(w => w.start); s.n = 0; paint(); },
    hint() { if (busy) return false; let r = solve(p, s.pos), back = false; if (!r || r.length > left()) { back = true; s.pos = p.worlds.map(w => w.start); s.n = 0; hist.length = 0; r = solve(p, s.pos); } for (const d of r.slice(0, 3)) go(d); return (back ? 'そこからは間に合わないので、最初から' : '') + (r.length > 3 ? '3手進めました。ここからまだ間に合います' : '家まで進めました'); },
    solve() { let r = solve(p, s.pos); if (!r || r.length > left()) { s.pos = p.worlds.map(w => w.start); s.n = 0; r = solve(p, s.pos); } for (const d of r) go(d); },
  };
}
export function size(p, W, H) { const K = p.worlds.length, v = [p.w, K * (p.h + 0.95), 'v'], a = [K * (p.w + 0.35), p.h + 0.95, 'h']; return Math.min(W / v[0], H / v[1]) >= Math.min(W / a[0], H / a[1]) ? v : a; }
export const help = p => ['1回の操作で、すべての世界のぽたが同時に動きます。全員が同時に家にいれば完成。', ...(p.limit ? ['「あと○手」がなくなる前に帰ります。最短より少し余裕があります。その手数で行ける道を考えるのが近道。「もどす」と手数も戻ります。'] : []), '世界ごとに動く向きがちがいます。盤の上の矢印は「上・右・下・左を押したら、どちらへ動くか」。', '生垣にぶつかったぽたは、その場に残ります。これを使って位置をずらすのがコツ。', ...(p.rules.door ? ['丸いスイッチに乗っている間だけ、同じ色のとびら（となりの世界）が開きます。'] : []), ...(p.rules.pit ? ['黒い穴に落ちる動きは、ひとつ前にもどります。'] : []), ...(p.rules.ice ? ['水色の氷の上では、ぶつかるまで滑ります。'] : []), '下の矢印か、盤面のスワイプで動きます。'];
