// 問題につく「条件」。旅の地図での予告と、パズル画面の札で同じ文を使う。fig は、はじめて出会ったときに見せる例の絵。
import { makeRng } from './rng.js';
import * as mines from './gen/mines.js';
import { GEN } from './gen/index.js';
import { params as sortP } from './gen/sort.js';
const S = (w, b) => `<svg viewBox="0 0 ${w} 60">${b}</svg>`, cell = (x, y, f = '#fff', s = 26) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="5" fill="${f}" stroke="#7f978c" stroke-width="1.500"/>`, tx = (x, y, t, f = '#1f3f38', z = 16) => `<text x="${x}" y="${y}" font-size="${z}" font-weight="700" text-anchor="middle" fill="${f}">${t}</text>`, arrow = (x, y, r = 0) => `<path d="M-11 0H10M3-7 10 0 3 7" transform="translate(${x} ${y}) rotate(${r})" stroke="#c94a20" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`, drop = (x, y, f, t) => `<circle cx="${x}" cy="${y}" r="13" fill="${f}"/>${tx(x, y + 5, t, '#fff', 14)}`, flower = (x, y, f = '#ff8f7a', k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${[0, 72, 144, 216, 288].map(a => `<circle cy="-9" r="7" fill="${f}" transform="rotate(${a})"/>`).join('')}<circle r="5" fill="#ffe08a"/></g>`;
const grid = f => `<svg viewBox="0 0 110 110">${[...Array(25).keys()].map(i => { const v = i === 12 ? 'n' : f(i % 5 - 2, Math.floor(i / 5) - 2); return cell(i % 5 * 22 + 1, Math.floor(i / 5) * 22 + 1, v === 'n' ? '#e4eed9' : v ? '#ffd35c' : '#8fbf8f', 20) + (v === 'n' ? tx(66 - 11, 61, '?', '#143129', 15) : v === 2 ? tx(i % 5 * 22 + 11, Math.floor(i / 5) * 22 + 17, '×2', '#5a3a00', 11) : ''); }).join('')}</svg>`;
const near = (x, y) => Math.abs(x) < 2 && Math.abs(y) < 2, RED = '#e5484d', BLUE = '#1f7fd0', PUR = '#8d45c4';
const MF = { cross: grid((x, y) => Math.abs(x) + Math.abs(y) === 1), far: grid((x, y) => !x || !y), heavy: grid((x, y) => near(x, y) ? ((x + y) & 1 ? 2 : 1) : 0) };
const T = {
  wrap: { name: 'ループ', text: '左右の端、上下の端どうしがつながっています。', fig: S(180, `<rect x="45" y="6" width="90" height="48" fill="#b4d0da" stroke="#2f8fb3" stroke-width="3" stroke-dasharray="6 4"/><path d="M45 30h22M113 30h22" stroke="#1fa2dc" stroke-width="10"/>` + arrow(156, 30) + arrow(24, 30)) },
  twin: { name: 'ふたごタイル', text: '同じ印のタイルは、いっしょに回ります。', fig: S(180, cell(36, 12, '#b4d0da', 36) + cell(108, 12, '#b4d0da', 36) + tx(54, 36, 'A', '#5a3fa8', 20) + tx(126, 36, 'A', '#5a3fa8', 20) + tx(90, 38, '↻', '#c94a20', 24)) },
  hide: { name: '数字かくし', text: '「?」の列は数字がかくれています。ほかの列から推理します。' },
  sand: { name: 'かくれ砂', text: '「?」の砂は、上の砂をどかすと色が分かります。' },
  hole: { name: '穴あき', text: '穴のとなりのタイルは、滑らせて動かせます。', fig: S(180, cell(28, 12, '#b4d0da', 36) + cell(66, 12, '#2b4753', 36) + arrow(66, 30) + cell(120, 12, '#2b4753', 36) + `<path d="M28 30h36" stroke="#1fa2dc" stroke-width="8"/>`) },
  shaft: { name: 'たて穴', text: '点線の輪は、上下の段の同じ番号とつながっています。', fig: S(180, [40, 104].map((x, i) => cell(x, 12, i ? '#d9cfe8' : '#b4d0da', 36) + `<circle cx="${x + 18}" cy="30" r="13" fill="#1fa2dc" stroke="#3b2a66" stroke-width="4" stroke-dasharray="6 4"/>` + tx(x + 18, 35, '①', '#fff', 13)).join('') + arrow(90, 30)) },
  color: { name: 'いろ水', text: '色のついたつぼみは、同じ色の水だけで咲きます。', fig: S(200, drop(18, 30, RED, '●') + arrow(48, 30) + flower(78, 30, RED) + tx(98, 22, '○', '#2f7d4f') + drop(128, 30, BLUE, '▲') + arrow(156, 30) + drop(184, 30, RED, '●') + tx(184, 12, '×', '#b3261e', 14)) },
  mix: { name: 'まぜ色', text: '紫◆のつぼみは、赤と青の水を合流させると咲きます。', fig: S(180, drop(28, 30, RED, '●') + tx(52, 36, '+') + drop(76, 30, BLUE, '▲') + arrow(108, 30) + flower(144, 30, PUR)) },
  axis: { name: '同じ軸', text: '同じ文字のタイルは、上と下の段でいっしょに回ります。', fig: S(180, cell(40, 12, '#b4d0da', 36) + cell(104, 12, '#d9cfe8', 36) + tx(58, 36, 'A', '#5a3fa8', 20) + tx(122, 36, 'A', '#5a3fa8', 20) + tx(90, 38, '↻', '#c94a20', 24)) },
  three: { name: '3つの世界', text: '3人のぽたを、同時に家へ帰します。' },
  door: { name: 'スイッチととびら', text: 'スイッチに乗っている間だけ、同じ色のとびらが、となりの世界で開きます。', fig: S(180, cell(24, 12, '#cfe6c4', 36) + `<circle cx="42" cy="30" r="11" fill="${PUR}"/>` + arrow(88, 30) + cell(118, 12, '#cdd5f2', 36) + `<path d="M124 18v24M148 18v24" stroke="${PUR}" stroke-width="5"/>`) },
  pit: { name: '落とし穴', text: '黒い穴に落ちる動きはできません（ひとつ前にもどります）。' },
  ice: { name: '氷', text: '氷の上では、何かにぶつかるまで滑ります。', fig: S(180, [30, 60, 90].map(x => cell(x, 16, '#bfe9f7', 28)).join('') + cell(120, 16, '#58a05a', 28) + arrow(76, 30)) },
  foe: { name: 'かげ', text: 'けると1マス動き、後ろがふさがっていると消えます。', fig: S(180, cell(20, 12, '#3a4470', 36) + tx(38, 36, 'かげ', '#ffe38a', 13) + arrow(76, 30) + cell(96, 12, '#58a05a', 36) + tx(150, 36, '消える', '#1f3f38', 14)) },
  thorn: { name: 'いばら', text: 'いばらの上で手番を終えると、手数をもう1つ使います。', fig: S(180, cell(30, 12, '#3a4470', 36) + `<path d="m35 44 6-20 6 20ZM47 44l6-20 6 20Z" fill="#d6456b"/>` + tx(122, 37, '−2手', '#96211a', 20)) },
  blink: { name: '動くいばら', text: '1手ごとに、出たり引っこんだりします。', fig: S(180, cell(30, 12, '#3a4470', 36) + `<path d="m35 44 6-20 6 20ZM47 44l6-20 6 20Z" fill="#d6456b"/>` + arrow(90, 30) + cell(114, 12, '#3a4470', 36) + `<circle cx="126" cy="30" r="3" fill="#d6456b"/><circle cx="138" cy="30" r="3" fill="#d6456b"/>`) },
  lock: { name: 'かぎととびら', text: '月のまえのとびらは、かぎを拾うと開きます。' },
  hush: { name: 'ひみつマス', text: 'あけると「安全」とだけ出るマスがあります。そこにほたるはいませんが、まわりの数は教えてくれません。', fig: S(180, cell(20, 12, '#4f9259', 36) + arrow(76, 30) + cell(100, 12, '#e4eed9', 36) + tx(118, 35, '安全', '#2f6b4a', 13) + tx(158, 36, '数は？', '#5d776e', 12)) },
  bed: { name: '花壇×ほたる', text: '白いマスはエリアの形が不明。数字は、まわり8マスにある花の数です。', fig: `<svg viewBox="0 0 100 100">${[...Array(9).keys()].map(i => cell(i % 3 * 32 + 3, Math.floor(i / 3) * 32 + 3, i % 4 ? '#fdfbf0' : '#c9e3a6', 30)).join('')}${tx(50, 57, '2', '#1f3f38', 20)}${flower(18, 18, '#fff')}${flower(82, 50, '#fff')}</svg>` },
};
for (const k in T) T[k].key = k;
const list = (type, r) => type === 'mines' ? [...r.clue.map(k => ({ ...mines.CLUES[k], key: 'm_' + k, fig: MF[k] })), ...(r.global ? [mines.GLOBALS[r.global]] : []), ...(r.hush ? [T.hush] : [])]
  : [...(type === 'slide' ? [T.hole] : type === 'deep' ? [T.shaft] : type === 'hbed' ? [T.bed] : []), ...Object.keys(T).filter(k => r[k] === true).map(k => T[k])];
export function preview(type, d, seed, odd = false) {
  if (type === 'sort') return list(type, { sand: sortP(d).hidden > 0 }); const G = GEN[type]; return G.pickRules ? list(type, G.pickRules(d, makeRng(seed), { odd })) : list(type, {});
}
export function rulesOf(type, p) {
  if (type === 'pipes') return list(type, { wrap: !!p.wrap, twin: !!p.twin }); if (type === 'nonogram') return list(type, { hide: !!p.hide }); if (type === 'sort') return list(type, { sand: !!p.hidden?.flat().some(Boolean) });
  if (type === 'mines') return list(type, { ...p.rules, hush: mines.hasHush(p) });
  return type === 'secret' ? [] : list(type, p.rules || {});
}
