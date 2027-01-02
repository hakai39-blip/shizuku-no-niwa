import { h, dpad, swipe } from './dom.js';
import { pota } from '../guide.js';
import { KIND, PROP, parse, start, move, rulesOf, solve, key, typeOf, cellOf } from '../gen/koto.js';
const PIC = [null,
  '<svg viewBox="0 0 40 40"><rect x="2" y="6" width="36" height="32" rx="9" fill="#3f8a4a"/><circle cx="11" cy="13" r="8" fill="#58a85a"/><circle cx="24" cy="11" r="9" fill="#66b765"/><circle cx="31" cy="20" r="7" fill="#58a85a"/><circle cx="14" cy="25" r="7" fill="#4d9b53"/></svg>',
  '<svg viewBox="0 0 40 40"><path d="M5 32 3 21 11 8l14-3 11 12 1 13-7 6H11Z" fill="#8d938f"/><path d="M11 8 25 5l3 9-13 5Z" fill="#b4bab4"/></svg>',
  '<svg viewBox="0 0 40 40"><rect x="1" y="1" width="38" height="38" rx="10" fill="#4aaed6"/><path d="M8 15q5-4 10 0t10 0M12 26q5-4 10 0t10 0" stroke="#c9eefb" stroke-width="2.500" fill="none" stroke-linecap="round"/></svg>',
  '<svg viewBox="-20 -20 40 40"><path d="M0 18V2" stroke="#4c8a3a" stroke-width="3"/><g fill="#f47f92">' + [0, 72, 144, 216, 288].map(a => `<circle cy="-12" r="6.500" transform="rotate(${a} 0 -4)"/>`).join('') + '</g><circle cy="-4" r="4.500" fill="#ffd54d"/></svg>'];
const say = ([k, v]) => `${KIND[k]}は${v < 10 ? PROP[v] : KIND[v - 10]}`, pic = (k, m = 'smile') => k ? PIC[k] : pota(m);
export function mount(el, p, st, api) {
  const L = p, { w, h: H, wall, e: E0 } = parse(L); let s = st || start(L), over = false, ani = 0; const hist = [], chips = h('div', { class: 'laws' }), board = h('div', { class: 'koto', style: `--w:${w};--h:${H}` }), pos = (e, c) => { e.style.transform = `translate(calc(var(--c)*${c % w}),calc(var(--c)*${Math.floor(c / w)}))`; };
  wall.forEach((v, c) => { if (v) { const e = h('div', { class: 'ks wall' }); pos(e, c); board.append(e); } }); const els = E0.map((_, i) => { const e = h('div', { 'data-i': i }); board.append(e); return e; }); el.append(h('div', { class: 'kwrap' }, chips, board));
  const paint = () => {
    const R = s.R || rulesOf(L, s), on = new Set(R.flatMap(r => r.slice(2))), f = [0, 0, 0, 0, 0]; for (const r of R) if (r[1] < 10) f[r[0]] |= 1 << r[1];
    els.forEach((e, i) => { const v = s.e[i]; e.hidden = v < 0; if (v < 0) return; const t = typeOf(v), c = cellOf(v); pos(e, c);
      if (t < 5) { const you = !!(f[t] & 1), face = over ? 'joy' : 'smile', k = t + face; e.className = 'ks ob' + (f[t] ? ' solid' : '') + (f[t] & 2 ? ' goal' : '') + (f[t] & 48 ? ' haz' : '') + (you ? ' you' : ''); if (e.dataset.k !== k) { e.dataset.k = k; e.innerHTML = pic(t, face); } }
      else { e.className = 'ks tag' + (t > 10 ? ' prop p' + (t - 11) : t === 10 ? ' is' : '') + (on.has(c) ? ' on' : ''); if (!e.dataset.k) { e.dataset.k = 't'; if (t < 10) e.append(h('i', { html: pic(t - 5) }), KIND[t - 5]); else e.textContent = t === 10 ? 'は' : PROP[t - 11]; } } });
    const l = [...new Set(R.map(say))]; chips.replaceChildren(...(l.length ? l.map(t => h('span', {}, t)) : [h('span', { class: 'none' }, 'いま効いている決まりはありません')])); api.info(`${hist.length}手`);
  };
  const go = (d, auto) => {
    if (over || (ani && !auto)) return false; if (s.dead) { api.toast('「わたし」がいません。「もどす」でやり直せます'); return false; } const n = move(L, s, d); if (!n) { api.sfx('no'); return false; }
    const a = (s.R || rulesOf(L, s)).map(say).sort().join(); hist.push(s); s = n; over = !!s.win; paint(); api.sfx(a !== s.R.map(say).sort().join() ? 'hint' : 'mark'); api.buzz(5); if (over) { api.win(); return true; } if (s.dead) { api.sfx('no'); api.toast('「わたし」がいなくなりました。「もどす」でやり直せます'); } api.change(); return true;
  };
  const off = swipe(board, d => go(d), true); api.tools(dpad(d => go(d))); paint(); const ANS = [...L.s].map(c => 'URDL'.indexOf(c));
  const route = () => { let t = start(L); const k = key(s); for (let i = 0; i < ANS.length; i++) { if (key(t) === k) return ANS.slice(i); t = move(L, t, ANS[i]); } return s.dead ? null : solve(L, s, 12000).path; }; // 答えの途中ならその続き、ちがえば探す
  return { state: () => s, go, destroy() { off(); clearInterval(ani); }, undo() { if (ani || !hist.length) return false; s = hist.pop(); over = false; paint(); }, restart() { if (ani) return; if (hist.length) hist.push(s); s = start(L); paint(); },
    hint() { if (ani) return false; let r = route(), msg = '次に何かを動かすところまで進めます'; if (!r) { hist.push(s); s = start(L); paint(); r = ANS; msg = 'ここからは難しいので、最初から進め直します'; } const q = r.slice(), rest = () => s.e.filter((v, i) => typeOf(E0[i]) !== 0).join(); ani = setInterval(() => { const b = rest(); go(q.shift(), true); if (!q.length || over || rest() !== b) { clearInterval(ani); ani = 0; } }, 170); return msg; },
    solve() { let r = route(); if (!r) { s = start(L); r = ANS; } for (const d of r) go(d, true); } };
}
export const size = p => [p.m[0].length, p.m.length + 1.3];
export const help = () => ['「わたし」になっている物が、「ゴール」になっている物にさわれば完成。', '言葉のタイルを「名前・は・性質」の順に、横（左から右）か、たて（上から下）に並べると、その決まりが効きます。くずすと、すぐ消えます。', '言葉のタイルは全部押せます。石垣だけは動きません。', '「ぽたはわたし」も、ただの決まりのひとつ。「岩はわたし」を作れば、岩を動かせます。「わたし」がだれもいなくなると動けません。', '「岩は花」のように物の名前を並べると、岩が全部花に変わります。', '何の決まりもない物は、すり抜けられます。', 'とまる＝通れない／押せる＝押して動かせる／しずむ＝入った物ごと消える／あぶない＝「わたし」がさわると消える', '「もどす」は何度でも。'];
