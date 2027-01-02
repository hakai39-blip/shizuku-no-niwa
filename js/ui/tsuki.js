import { h, dpad, swipe } from './dom.js';
import { pota } from '../guide.js';
import { start, move, solve } from '../gen/tsuki.js';
const ROCK = '<svg viewBox="0 0 40 40"><path d="M5 32 3 21 11 8l14-3 11 12 1 13-7 6H11Z" fill="#8a90a8"/><path d="M11 8 25 5l3 9-13 5Z" fill="#b9bfd6"/></svg>', BUSH = '<svg viewBox="0 0 40 40"><rect x="2" y="6" width="36" height="32" rx="9" fill="#2f5a55"/><circle cx="11" cy="13" r="8" fill="#417a6c"/><circle cx="24" cy="11" r="9" fill="#4c8a78"/><circle cx="31" cy="20" r="7" fill="#417a6c"/><circle cx="14" cy="25" r="7" fill="#386b62"/></svg>';
const FOE = '<svg viewBox="0 0 40 40"><path d="M6 36V19a14 14 0 0 1 28 0v17l-5-4-4.500 4-4.500-4-4.500 4-4.500-4Z" fill="#2b2444" stroke="#a694e0" stroke-width="2"/><ellipse cx="15" cy="19" rx="3" ry="4" fill="#ffe38a"/><ellipse cx="25" cy="19" rx="3" ry="4" fill="#ffe38a"/></svg>', THORN = '<svg viewBox="0 0 40 40"><path d="M3 35 9 12l6 23ZM14 35l6-26 6 26ZM25 35l6-23 6 23Z" fill="#d6456b" stroke="#7c1d3a" stroke-width="1.500" stroke-linejoin="round"/></svg>';
const MOON = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="#ffe38a" opacity=".3"/><path d="M25 5a16 16 0 1 0 0 30A18 18 0 0 1 25 5Z" fill="#ffd95a"/></svg>', KEY = '<svg viewBox="0 0 40 40" fill="none" stroke="#ffc83d" stroke-width="4.500" stroke-linecap="round"><circle cx="13" cy="20" r="7"/><path d="M20 20h15M34 20v7M27 20v5"/></svg>', DOOR = '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="6" fill="#8a5a2c" stroke="#ffc83d" stroke-width="2.500"/><circle cx="20" cy="17" r="5" fill="#2a1a0c"/><path d="m17 29 1.500-10h3L23 29Z" fill="#2a1a0c"/></svg>';
export function mount(el, p, st, api) {
  let s = st || start(p), over = false, ani = 0; const hist = [], at = (e, c) => { e.style.transform = `translate(calc(var(--c)*${c % p.w}),calc(var(--c)*${Math.floor(c / p.w)}))`; return e; };
  const bd = h('div', { class: 'tsuki', style: `--w:${p.w};--h:${p.h}` }), add = (c, cls, html) => { const e = at(h('div', { class: 'ks ' + cls, html }), c); bd.append(e); return e; };
  p.wall.forEach(c => add(c, 'bush', BUSH)); p.thorn.forEach(c => add(c, 'thn up', THORN)); const blink = [p.blinkA, p.blinkB].map(l => l.map(c => add(c, 'thn', THORN))); add(p.goal, 'goal', MOON);
  const keyE = p.key >= 0 ? add(p.key, 'kky', KEY) : null, door = p.door >= 0 ? add(p.door, 'kdoor', DOOR) : null, rocks = p.rocks.map(c => add(c, 'rock', ROCK)), foes = p.foes.map(c => add(c, 'foe', FOE)), me = add(p.start, 'me', pota('smile')); el.append(bd);
  api.tools(dpad(d => go(d)));
  const paint = () => { blink.forEach((l, k) => l.forEach(e => e.classList.toggle('up', (s.t & 1) === k))); rocks.forEach((e, i) => at(e, s.rocks[i])); foes.forEach((e, i) => { const c = s.foes[i]; e.classList.toggle('gone', c < 0); if (c >= 0) at(e, c); }); at(me, s.me); me.innerHTML = pota(over ? 'joy' : s.left <= 0 || s.hurt ? 'oops' : 'smile'); if (keyE) keyE.hidden = s.key; if (door) door.hidden = s.key; api.info(`あと${s.left}手`); };
  const go = d => {
    if (over) return false; if (s.left <= 0) { api.sfx('no'); api.toast('夜が明けちゃった！「もどす」か「最初から」でやり直せるよ'); return false; }
    const n = move(p, s, d); if (!n) { api.sfx('no'); return false; } hist.push(s); s = n; over = !!n.win; paint(); if (over) { api.win(); return true; }
    if (n.act !== 'move') { me.animate?.([{ translate: '0 0' }, { translate: `${[0, 22, 0, -22][d]}% ${[-22, 0, 22, 0][d]}%` }, { translate: '0 0' }], 130); } api.sfx(n.hurt ? 'no' : n.act === 'move' ? 'mark' : 'tap'); api.buzz(n.hurt ? [20, 30, 20] : 5); if (s.left <= 0) api.toast('手数がなくなりました。「もどす」でやり直せます'); api.change(); return true;
  };
  const off = swipe(bd, d => go(d)); paint();
  return { state: () => s, go, destroy() { off(); clearInterval(ani); }, undo() { if (ani || !hist.length) return false; s = hist.pop(); over = false; paint(); }, restart() { if (ani) return; hist.push(s); s = start(p); paint(); },
    hint() { if (ani) return false; let r = solve(p, s), back = false; if (!r) { back = true; hist.push(s); s = start(p); paint(); r = solve(p, s); } const q = r.slice(0, 3); ani = setInterval(() => { go(q.shift()); if (!q.length || over) { clearInterval(ani); ani = 0; } }, 190); return back ? 'そこからは間に合わないので、最初から3手進めます' : '3手進めます。ここからまだ間に合います'; },
    solve() { let r = solve(p, s); if (!r) { s = start(p); r = solve(p, s); } for (const d of r) go(d); } };
}
export const size = p => [p.w + 0.2, p.h + 0.2];
export const help = p => ['「あと○手」がなくなる前に、月まで行けば完成。ちょうど最短でなくても大丈夫です。', '岩に向かって進むと、ける動きになります。岩だけが1マス動き、ぽたはその場のまま。それでも1手使います。', ...(p.rules.foe ? ['「かげ」もけって動かせます。後ろに物や壁があるときにけると、消えます。'] : []), ...(p.rules.thorn || p.rules.blink ? ['いばらのマスで手番を終えると、手数をもう1つよけいに使います。いばらに乗ったかげは消えます。'] : []), ...(p.rules.blink ? ['出たり引っこんだりするいばらは、1手ごとに入れかわります。動いた「あと」に出ているかどうかで決まります。'] : []), ...(p.rules.lock ? ['月のまえのとびらは、かぎを拾うと開きます。'] : []), '「もどす」は何度でも使えて、手数も元に戻ります。'];
