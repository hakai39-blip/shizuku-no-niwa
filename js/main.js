import { $, h, icon } from './ui/dom.js';
import { MATS, PUZZLES, GARDENS, ITEMS, ITEM, ANIMALS, SCENES, LAND, MAX_LV, NEXT_LV, levelNeed } from './catalog.js';
import * as E from './economy.js';
import { Garden, phaseNow } from './garden.js';
import { make } from './make.js';
import { rulesOf, preview } from './rules.js';
import { ensureTrail, reachable, nextOf, advance, chest } from './trail.js';
import { talk, talking, hush, pota } from './guide.js';
import { tutorial } from './tutorial.js';
import { sfx, buzz, unlock, setSound } from './audio.js';
import { UI } from './ui/index.js';
import { LEVELS } from './gen/koto-levels.js';
import { WorldMap, nodeAt as nodeOf } from './worldmap.js';
const KEY = 'shizuku-no-niwa-v1';

// ---- セーブ ----
let save = load();
function normalize(o) {
  if (!o || o.v !== 1 || !Array.isArray(o.gardens)) throw new Error('形式が違います');
  const n = E.newSave(), s = { ...n, ...o, mats: { ...n.mats, ...o.mats }, skill: { ...n.skill, ...o.skill }, plays: o.plays || {}, opt: { ...n.opt, ...o.opt } };
  if (o.sound === false && !o.opt) s.opt.se = s.opt.vib = false; delete s.sound; if (!E.BASE[s.opt.base]) s.opt.base = 'mid';
  s.open = [...new Set([...n.open, ...(o.open || []), ...E.TYPES.filter(t => s.skill[t].n > 0)])].filter(t => UI[t]);
  for (const k in s.plays) { const c = s.plays[k]; if (!c?.p) { delete s.plays[k]; continue; } if (!c.type) Object.assign(c, { type: k, free: true, mat: PUZZLES[k]?.mat }); if (!UI[c.type]) delete s.plays[k]; }
  if (o.kotoV !== 2) { s.kotoV = 2; s.koto = []; for (const k in s.plays) if (s.plays[k].type === 'koto') delete s.plays[k]; } // 立て札の森は作り直したので、古い盤と「解いた面」は引きつがない（腕前は残る）
  for (const k in n.mats) if (!Number.isFinite(s.mats[k]) || s.mats[k] < 0) s.mats[k] = 0;
  s.gardens = n.gardens.map((g, i) => ({ ...g, ...o.gardens[i] }));
  for (const g of s.gardens) for (const k in g.cells) if (!ITEM[g.cells[k]?.id] || !/^-?\d,-?\d$/.test(k)) delete g.cells[k];
  for (const k in s.inv) if (!ITEM[k]) delete s.inv[k];
  if (!s.gardens[s.cur]) s.cur = 0;
  if (o.bal !== 2) { s.bal = 2; if (s.trail) s.trail.layers.forEach((L, l) => L.forEach((x, i) => { if (l < s.trail.pos || s.plays[`t${l}_${i}`]) return; const n = s.skill[x.t]?.n || 0; if (['hard', 'odd'].includes(x.k) && n < (x.k === 'odd' ? 4 : 3)) { x.k = n ? 'normal' : 'easy'; x.o = false; } x.d = null; })); } // 難しさの見直しを、進行中の旅にも反映
  if (s.trail) { let k = 0; for (const L of s.trail.layers) for (const x of L) if (!UI[x.t]) { const f = s.open.filter(t => !L.some(y => y.t === t)); x.t = (f.length ? f : s.open)[k++ % (f.length || s.open.length)]; x.d = null; } } // なくなったパズルの場所は、別のパズルに置きかえる
  return s;
}
function load() {
  let raw = null; try { raw = localStorage.getItem(KEY); if (raw) return normalize(JSON.parse(raw)); }
  catch (e) { try { if (raw) localStorage.setItem(KEY + '-broken', raw); } catch {} } // 読めない記録は消さずに残す
  return E.newSave();
}
let warned = false;
function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { if (!warned) { warned = true; toast('この環境では記録を保存できません'); } } }

// ---- 共通の画面部品 ----
let tt; function toast(m, ms = 2600) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), ms); }
const btn = (label, f, cls = '') => h('button', { class: 'btn ' + cls, onclick: f }, label);
const cost = c => h('div', { class: 'cost' }, Object.entries(c).map(([k, v]) => h('span', { 'aria-label': `${MATS[k]}${v}` }, icon(k), v)));
const img = (kind, id, cls = '') => h('img', { src: garden.thumb(kind, id), alt: '', class: cls });
const layers = [];
function open(kids, { mid = false, lock = false, onclose } = {}) {
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' }, kids), shade = h('div', { class: 'shade' + (mid ? ' mid' : ''), onclick: e => { if (e.target === shade && !lock) L.close(); } }, sheet);
  const L = { lock, close() { const i = layers.indexOf(L); if (i < 0) return; layers.splice(i, 1); shade.remove(); onclose?.(); } };
  layers.push(L); $('#layer').append(shade); return L;
}
const head = (t, c) => h('div', { class: 'sh' }, h('h2', {}, t), h('button', { class: 'rb', 'aria-label': '閉じる', onclick: c }, icon('close')));
const ask = (title, text, yes, f) => { const L = open([h('h2', {}, title), h('p', { class: 'sub' }, text), h('div', { class: 'row fill' }, btn('やめる', () => L.close(), 'sec'), btn(yes, () => { L.close(); f(); }))], { mid: true }); };

// ---- 庭の画面 ----
const app = $('#app'), setOpt = () => { setSound(save.opt); app.dataset.sym = save.opt.sym ? 1 : 0; }, G = () => save.gardens[save.cur], lvNow = () => E.levelOf(save.cur, E.beauty(G()));
const phase = () => save.time === 'auto' ? phaseNow() : save.time;
let garden, tray = null, tool = null, picked = null;
function showGarden(refit = true) { app.dataset.phase = phase(); garden.show(save.cur, G(), save.best[save.cur], phase(), refit); drawTop(); drawSide(); drawNav(); }
let lastMats = {};
function drawTop() {
  const g = save.cur, b = E.beauty(G()), lv = lvNow(), a = levelNeed(g, lv), n = lv < MAX_LV ? levelNeed(g, lv + 1) : a;
  $('#top').replaceChildren(
    h('button', { class: 'gname', onclick: gardenList, 'aria-label': '庭をえらぶ' }, h('div', { class: 'lv' }, h('small', {}, 'Lv'), lv),
      h('div', { class: 't' }, GARDENS[g].name, h('small', {}, lv < MAX_LV ? `景観 ${b} / ${n}` : `景観 ${b}・完成`)), h('div', { class: 'pbar' }, h('i', { style: `width:${lv < MAX_LV ? Math.max(3, (b - a) / (n - a) * 100) : 100}%` }))),
    h('div', { class: 'mats' }, Object.keys(MATS).map(k => h('div', { class: 'mat' + (save.mats[k] > (lastMats[k] ?? 1e9) ? ' up' : ''), 'aria-label': `${MATS[k]} ${save.mats[k]}` }, icon(k), save.mats[k]))));
  lastMats = { ...save.mats };
}
function drawSide() {
  const T = { auto: '時刻に合わせる', day: '昼', dusk: '夕方', night: '夜' }, o = Object.keys(T);
  $('#side').replaceChildren(h('button', { class: 'rb', 'aria-label': '設定', onclick: settings }, icon('gear')), h('button', { class: 'rb', 'aria-label': 'ヘルプ', onclick: () => helpCenter() }, icon('help')),
    h('button', { class: 'rb', 'aria-label': '時間帯：' + T[save.time], onclick: () => { save.time = o[(o.indexOf(save.time) + 1) % 4]; store(); app.dataset.phase = phase(); garden.setPhase(phase()); drawSide(); toast('時間帯：' + T[save.time]); } }, icon(save.time)),
    h('button', { class: 'rb', 'aria-label': '写真をとる', onclick: photo }, icon('cam')));
}
function drawNav() {
  const left = save.daily.tasks.filter(t => t.have < t.need).length;
  $('#pota').replaceChildren(h('button', { class: 'pb1', 'aria-label': 'ぽたに相談する', html: pota('smile'), onclick: () => talk(advice()) }));
  $('#nav').replaceChildren(h('button', { onclick: zukan }, icon('book'), '図鑑'), h('button', { class: 'main', onclick: trailMap }, icon('puzzle'), save.trail?.pos ? '旅のつづき' : '旅に出る', left ? h('span', { class: 'dot', 'aria-label': `おねがい残り${left}` }, left) : null), h('button', { onclick: () => openTray() }, icon('decor'), 'かざる'));
}
async function photo() {
  const src = await garden.photo(); if (!src) return toast('写真をとれませんでした');
  const bmp = await createImageBitmap(src), c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, c.height);
  ({ day: ['#8fcfe8', '#d8f0ec', '#f7f1da'], dusk: ['#7d82b8', '#f0a68e', '#ffdca6'], night: ['#141c44', '#33407c', '#6b6aa8'] })[phase()].forEach((k, i) => g.addColorStop(i / 2, k)); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0);
  c.toBlob(async b => {
    const f = new File([b], 'shizuku-no-niwa.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = h('a', { href: URL.createObjectURL(b), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('写真を保存しました');
  });
}
function gardenList() {
  const col = ['#5fa443', '#d3a74f', '#c9563a', '#7a9fc4', '#6b5fb5'];
  const L = open([head('庭をえらぶ', () => L.close()), h('div', { class: 'gl' }, GARDENS.map((g, i) => { const ok = E.gardenOpen(save, i); return h('button', { class: 'gi', disabled: !ok, 'aria-current': i === save.cur, onclick() { L.close(); save.cur = i; store(); showGarden(); } }, h('span', { class: 'sw', style: `background:${ok ? col[i] : '#a9b9af'}` }, i + 1), h('span', {}, h('b', {}, g.name), h('small', {}, ok ? `景観 ${E.beauty(save.gardens[i])}` : `「${GARDENS[i - 1].name}」がLv${NEXT_LV}になるとひらきます`)), ok ? h('b', {}, 'Lv' + save.best[i]) : null); }))]);
}

// ---- かざる ----
function openTray(tab = tray || 'g' + save.cur) {
  tray = tab; tool = null; hideBar(); app.classList.add('edit'); $('#tray').hidden = false; garden.setTool(null); drawTray(); garden.resize(); garden.fit(); bar('飾りをえらんで、島をタップ');
}
function closeTray() { tray = null; tool = null; garden.setTool(null); app.classList.remove('edit'); $('#tray').hidden = true; hideBar(); garden.resize(); garden.fit(); }
function drawTray() {
  const old = $('#tray .goods')?.scrollTop || 0, sx = $('#tray .tabs')?.scrollLeft || 0, land = G().land, tabs = [...GARDENS.map((g, i) => E.gardenOpen(save, i) && ['g' + i, g.name.slice(-2) === '草原' ? '草原' : ['', '浜', '里', '谷', '浮島'][i]]).filter(Boolean), ['inv', 'しまった物']];
  if (land < 3) tabs.push(['land', '開拓']);
  if (!tabs.some(t => t[0] === tray)) tray = 'g' + save.cur;
  const go = h('div', { class: 'goods' });
  if (tray === 'inv') { const l = Object.entries(save.inv).filter(e => e[1] > 0); go.append(...(l.length ? l.map(([id, n]) => card(ITEM[id], n)) : [h('p', { class: 'note' }, '庭の飾りをタップして「しまう」と、ここに入ります。置き直しは無料です。')])); }
  else if (tray === 'land') { const c = E.landCost(save.cur, land + 1); go.append(h('div', { class: 'note' }, h('p', {}, `かわいた土地をひらいて、${LAND[land]}×${LAND[land]} から ${LAND[land + 1]}×${LAND[land + 1]} に広げます。`), h('div', { style: 'margin:10px;font-size:1.2em' }, cost(c)), btn('開拓する', expand))); }
  else go.append(...ITEMS.filter(i => i.g === +tray[1]).map(i => card(i, save.inv[i.id] || 0)));
  $('#tray').replaceChildren(h('div', { class: 'th' }, h('div', { class: 'tabs' }, tabs.map(([k, n]) => h('button', { class: 'tab', 'aria-pressed': String(k === tray), onclick() { tray = k; tool = null; garden.setTool(null); drawTray(); } }, n))), h('button', { class: 'rb', style: 'background:#e4eee6;box-shadow:none', 'aria-label': '閉じる', onclick: closeTray }, icon('close'))), go);
  go.scrollTop = old; $('#tray .tabs').scrollLeft = sx;
}
function card(it, have) {
  const ok = E.itemOpen(save, it) || have > 0, pay = E.canPay(save.mats, it.cost);
  return h('button', { class: 'good' + (ok ? '' : ' lock') + (!have && !pay ? ' poor' : ''), 'aria-pressed': String(tool?.id === it.id), onclick() {
    if (!ok) return toast(`${GARDENS[it.g].name} Lv${it.lv} でひらきます`);
    if (!have && !pay) return toast('素材が足りません。パズルで集めましょう');
    tool = { id: it.id }; garden.setTool(tool); sfx('tap'); bar(`${it.name}を置く場所をタップ`); drawTray();
  } }, img('i', it.id), h('b', {}, ok ? it.name : `Lv${it.lv}`), ok ? (have ? h('span', { class: 'sub' }, '無料で置ける') : cost(it.cost)) : null, have ? h('span', { class: 'have' }, '×' + have) : null);
}
function expand() {
  const g = G(), c = E.landCost(save.cur, g.land + 1); if (!E.canPay(save.mats, c)) return toast('素材が足りません。パズルで集めましょう');
  E.pay(save.mats, c); g.land++; store(); sfx('level'); toast('土地がひろがりました'); showGarden(); drawTray();
}
function bar(text, ...bs) { $('#bar').hidden = false; $('#bar').replaceChildren(h('span', {}, text), ...bs.map(([t, f]) => h('button', { onclick: f }, t))); }
function hideBar() { $('#bar').hidden = true; picked = null; garden?.mark(null); }
function changed(key) { garden.sync(key); const lv = save.best[save.cur], ev = E.refresh(save, save.cur); store(); drawTop(); if (tray) drawTray(); if (save.best[save.cur] > lv) garden.show(save.cur, G(), save.best[save.cur], phase(), false); ev.forEach(e => queue.push(e)); setTimeout(next, 500); }
function onTile(key, x, z) {
  if (!key) { if (!tray) hideBar(); return; }
  const g = G(), land = E.inLand(g, x, z);
  if (!tool) { if (!land && g.land < 3) { if (!tray) openTray('land'); else { tray = 'land'; drawTray(); } } else if (!tray) hideBar(); return; }
  if (!land) return toast('先に「開拓」で土地をひろげましょう');
  if (g.cells[key]) return toast('ここにはもう飾りがあります');
  if (tool.move) { const c = g.cells[tool.move]; delete g.cells[tool.move]; g.cells[key] = c; tool = null; garden.setTool(null); hideBar(); if (tray) bar('飾りをえらんで、島をタップ'); sfx('put'); return changed(key); }
  const id = tool.id, it = ITEM[id];
  if (save.inv[id] > 0) save.inv[id]--; else if (E.canPay(save.mats, it.cost)) E.pay(save.mats, it.cost); else { tool = null; garden.setTool(null); drawTray(); return toast('素材が足りません'); }
  g.cells[key] = { id, r: Math.round(garden.view.yaw / (Math.PI / 2)) & 3 }; sfx('put'); buzz(12);
  if (!(save.inv[id] > 0) && !E.canPay(save.mats, it.cost)) { tool = null; garden.setTool(null); bar('飾りをえらんで、島をタップ'); }
  changed(key); if (tool) garden.showGrid(); if (save.intro === 2) { save.intro = 3; store(); setTimeout(() => talk([{ t: 'わあ、すてき！ 庭がひとつ明るくなったね。', m: 'joy' }, '飾りが増えると景観が上がって、新しい飾りや動物がやってくるよ。', '困ったら、左下のぼくをタップしてね。いってらっしゃい！']), 900); }
}
function onItem(key) {
  const c = G().cells[key]; if (!c) return; picked = key; garden.mark(key); sfx('tap');
  const back = () => { hideBar(); if (tray) bar('飾りをえらんで、島をタップ'); };
  bar(ITEM[c.id].name, ['動かす', () => { tool = { move: key }; garden.setTool(tool); garden.mark(key); bar('動かす先をタップ', ['やめる', () => { tool = null; garden.setTool(null); back(); }]); }], ['回す', () => { c.r = ((c.r || 0) + 1) & 3; sfx('tap'); garden.sync(); garden.mark(key); store(); }], ['しまう', () => { delete G().cells[key]; save.inv[c.id] = (save.inv[c.id] || 0) + 1; back(); sfx('mark'); changed(); }], ['✕', back]);
}
function onPet(a, x, y) {
  sfx('pet'); buzz(10); const e = h('div', { class: 'heart', style: `left:${x}px;top:${y - 20}px` }, '♥'); app.append(e); setTimeout(() => e.remove(), 1100);
  if (!save.daily.pet[a.id]) { save.daily.pet[a.id] = 1; const k = 'wsln'[Math.floor(Math.random() * 4)], v = 5 + 3 * a.g + save.best[a.g]; save.mats[k] += v; store(); drawTop(); toast(`${a.name}が${MATS[k]}を${v}こくれました`); } else toast(`${a.name}はうれしそう`);
}

// ---- お知らせ（1つずつ出す） ----
const queue = []; let showing = false;
function next() {
  if (showing || playing || talking() || layers.length || !queue.length) return; showing = true; const e = queue.shift(); let L; const fin = () => { showing = false; next(); };
  if (e.type === 'scene') { sfx('hint'); L = open([h('p', { class: 'sub' }, '風景を見つけました'), h('div', { class: 'row' }, img('i', e.scene.a), img('i', e.scene.b)), h('h2', {}, e.scene.name), h('div', { class: 'big' }, icon('x'), '+3'), btn('うれしい', () => L.close())], { mid: true, onclose: fin }); }
  else if (e.type === 'trail') { sfx('level'); L = open([h('span', { class: 'gf bigf', html: pota('joy') }), h('p', { class: 'sub' }, `「${e.name}」を歩ききりました`), h('h2', {}, '宝箱をひらいた！'), cost(e.box), e.unlock ? h('div', { class: 'unl' }, h('span', { class: 'nd ' + e.unlock }, h('span', { class: 'art', html: ART[e.unlock] })), h('div', {}, h('b', {}, `新しいパズル「${PUZZLES[e.unlock].name}」`), h('p', { class: 'sub' }, PUZZLES[e.unlock].desc))) : null, h('div', { class: 'row fill' }, btn('庭へ', () => { L.close(); if (mapOn) leaveMap(); }, 'sec'), btn('つぎの旅へ', () => { L.close(); if (!mapOn) trailMap(); }))], { mid: true, onclose: fin }); }
  else if (e.type === 'gift') { L = open([h('h2', {}, save.days === 1 ? 'しずくの庭へようこそ' : 'おかえりなさい'), h('p', { class: 'sub' }, save.days === 1 ? 'かわいた小さな島を、パズルで集めた素材で庭に育てましょう。はじめの贈りものです。' : '今日の贈りものと、あたらしいおねがいが届いています。'), cost(save.daily.gift), btn('受けとる', () => L.close())], { mid: true, onclose: fin }); }
  else { sfx('level'); L = open([h('p', { class: 'sub' }, GARDENS[e.g].name), h('h2', {}, e.lv === MAX_LV ? '庭が完成しました' : `庭がLv${e.lv}になりました`), h('div', { class: 'big' }, icon('x'), '+' + e.bonus.x), e.items.length || e.animals.length ? h('div', { class: 'new' }, e.items.map(i => h('div', {}, img('i', i.id), i.name)), e.animals.map(a => h('div', {}, img('a', a.id), a.name + 'が来た'))) : h('p', { class: 'sub' }, '島の緑がすこし濃くなりました'), e.garden ? h('p', {}, h('b', {}, `「${GARDENS[e.garden].name}」へ行けるようになりました`)) : null, h('div', { class: 'row' }, e.garden ? btn('あとで', () => L.close(), 'sec') : null, btn(e.garden ? '行ってみる' : 'つづける', () => { L.close(); if (e.garden) { if (tray) closeTray(); save.cur = e.garden; store(); showGarden(); } }))], { mid: true, onclose: fin }); }
}
function checkDay() { if (E.ensureDaily(save)) { store(); queue.push({ type: 'gift' }); if (garden) { drawTop(); drawNav(); } return true; } }

// ---- パズル選択 ----
const ART = {
  pipes: '<svg viewBox="0 0 46 46" fill="none" stroke-linecap="round"><path d="M4 23h14c6 0 5 14 11 14h13M23 26V5" stroke="#8fd6f2" stroke-width="9"/><path d="M4 23h14c6 0 5 14 11 14h13M23 26V5" stroke="#fff" stroke-width="3"/></svg>',
  queens: '<svg viewBox="-23 -23 46 46"><g fill="#fff">' + [0, 60, 120, 180, 240, 300].map(a => `<ellipse cy="-12" rx="6.500" ry="9" transform="rotate(${a})"/>`).join('') + '</g><circle r="6" fill="#f5b53a"/></svg>',
  nonogram: '<svg viewBox="0 0 46 46">' + ['01010', '11111', '11111', '01110', '00100'].flatMap((r, y) => [...r].map((v, x) => `<rect x="${1 + x * 9}" y="${1 + y * 9}" width="8" height="8" rx="1.500" fill="${+v ? '#ffcb45' : '#46558f'}"/>`)).join('') + '</svg>',
  mines: '<svg viewBox="0 0 46 46"><circle cx="23" cy="24" r="19" fill="#f7ffb0" opacity=".28"/><g fill="#fff" opacity=".9"><ellipse cx="15" cy="18" rx="10" ry="6" transform="rotate(35 15 18)"/><ellipse cx="31" cy="18" rx="10" ry="6" transform="rotate(-35 31 18)"/></g><ellipse cx="23" cy="19" rx="5" ry="8" fill="#26352f"/><ellipse cx="23" cy="31" rx="6" ry="8" fill="#eaff6b"/></svg>',
  koto: '<svg viewBox="0 0 46 46"><path d="M23 26v17" stroke="#fff" stroke-width="5" stroke-linecap="round"/><rect x="4" y="5" width="38" height="24" rx="5" fill="#fff"/><path d="M11 13h12M11 21h7M27 21h8m-4-4 4 4-4 4" stroke="#96501f" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  hue: '<svg viewBox="0 0 46 46" fill="none" stroke-linecap="round"><path d="M4 12h15c8 0 6 11 23 11" stroke="#ff8f93" stroke-width="8"/><path d="M4 34h15c8 0 6-11 23-11" stroke="#8cc4ff" stroke-width="8"/><path d="M34 23h9" stroke="#d3a6ff" stroke-width="10"/></svg>',
  slide: '<svg viewBox="0 0 46 46"><g fill="#fff"><rect x="2" y="2" width="19" height="19" rx="4"/><rect x="25" y="2" width="19" height="19" rx="4"/><rect x="2" y="25" width="19" height="19" rx="4"/></g><path d="M2 11h19M34 2v19M11 25v19" stroke="#2f9fc9" stroke-width="5"/><rect x="26" y="26" width="17" height="17" rx="4" fill="none" stroke="#fff" stroke-width="2.500" stroke-dasharray="4 3"/></svg>',
  deep: '<svg viewBox="0 0 46 46"><path d="M23 22 44 32 23 43 2 32Z" fill="#b9a6e8"/><path d="M23 3 44 13 23 24 2 13Z" fill="#fff"/><path d="M23 12v21" stroke="#2f9fc9" stroke-width="6" stroke-linecap="round"/></svg>',
  cube: '<svg viewBox="0 0 46 46"><path d="M23 2 42 12 23 22 4 12Z" fill="#fff"/><path d="M4 12 23 22v22L4 34Z" fill="#a9dcf2"/><path d="M42 12 23 22v22l19-10Z" fill="#5db6dc"/><path d="M13 17v11l10 5V22M33 17v11l-10 5" stroke="#fff" stroke-width="3" fill="none" stroke-linejoin="round"/></svg>',
  moons: '<svg viewBox="0 0 46 46"><path d="M21 6a13 13 0 1 0 0 26A15 15 0 0 1 21 6Z" fill="#ffe38a"/><path d="M27 15a13 13 0 1 1 0 26 15 15 0 0 0 0-26Z" fill="#fff"/></svg>',
  tsuki: '<svg viewBox="0 0 46 46"><path d="M32 3a13 13 0 1 0 9 21A15 15 0 0 1 32 3Z" fill="#ffe38a"/><path d="M5 42 3 33l6-9 11-2 8 8 1 8-6 5H10Z" fill="#fff"/><path d="m8 8 8 0m-4-4 4 4-4 4" stroke="#fff" stroke-width="3.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  hbed: '<svg viewBox="0 0 46 46"><rect x="3" y="3" width="40" height="40" rx="8" fill="#fff"/><path d="M23 3v40M3 23h40" stroke="#7c9a78" stroke-width="2"/><text x="13" y="19" font-size="16" font-weight="700" text-anchor="middle" fill="#31572f">2</text><g fill="#f47f92"><circle cx="33" cy="9" r="4"/><circle cx="37" cy="14" r="4"/><circle cx="29" cy="14" r="4"/></g><circle cx="33" cy="13" r="3" fill="#ffd54d"/><circle cx="13" cy="33" r="6" fill="#eaff6b" stroke="#9aa82c" stroke-width="1.500"/></svg>',
  secret: '<svg viewBox="0 0 46 46" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M8 38V24h15V9h11" stroke="#fff" stroke-width="6"/><circle cx="8" cy="38" r="5" fill="#fff"/><path d="m31 3 8 6-8 6" stroke="#fff" stroke-width="5"/><text x="35" y="41" font-size="21" font-weight="700" text-anchor="middle" fill="#ffd35c">?</text></svg>',
  sort: '<svg viewBox="0 0 46 46"><path d="M6 4v30a7 7 0 0 0 14 0V4Z" fill="#fff"/><path d="M8 26h10v8a5 5 0 0 1-10 0Z" fill="#4aa3df"/><path d="M8 16h10v10H8Z" fill="#f7c33c"/><path d="M27 4v30a7 7 0 0 0 14 0V4Z" fill="#fff"/><path d="M29 20h10v14a5 5 0 0 1-10 0Z" fill="#62b562"/></svg>',
};
let mode = 'normal';
const taskText = t => ({ type: () => `「${PUZZLES[t.type].name}」を${t.need}問とく`, step: () => `旅を${t.need}歩すすむ`, nohint: () => `ヒントなし・ミスなしで${t.need}問とく`, hard: () => '「むずかしめ」か関門をとく', gate: () => '関門をこえる', variety: () => `${t.need}種類のパズルをとく` })[t.kind]();
const rcard = r => h('p', { class: 'rule' }, h('b', {}, r.name), r.text);
const dailyBox = () => h('div', { class: 'daily' }, h('h3', {}, '今日のおねがい', h('span', {}, save.daily.all ? '全部かなえました' : [icon('x'), '1つずつ、全部で+2'])), save.daily.tasks.map(t => h('div', { class: t.have >= t.need ? 'ok' : '' }, taskText(t), h('b', {}, t.have >= t.need ? '✓' : `${t.have}/${t.need}`))));

// ---- 旅の地図 ----
const NCOL = { pipes: '#20708f', queens: '#44783a', nonogram: '#33428a', sort: '#94552f', mines: '#2c5a4c', koto: '#96501f', hue: '#b03a68', slide: '#0f6f6c', deep: '#4b3f9e', cube: '#1f63a8', moons: '#5b3d8f', hbed: '#5d7a1c', secret: '#3b4652', tsuki: '#2b3a78' };
let map = null, mapOn = false, sel = null;
function trailMap() {
  checkDay(); hideBar(); if (tray) closeTray(); const t = ensureTrail(save), el = $('#map'); store(); garden.stop(); app.classList.add('mapm'); el.hidden = false; mapOn = true;
  const pins = h('div', { class: 'pins' }), card = h('div', { class: 'mcard' }), away = h('button', { class: 'back2', hidden: true, onclick: () => map.center() }, 'いまの場所へ'), left = save.daily.tasks.filter(x => x.have < x.need).length;
  el.replaceChildren(pins, h('div', { class: 'mh' }, h('button', { class: 'rb', 'aria-label': '庭へもどる', onclick: leaveMap }, icon('back')), h('div', { class: 'mt' }, h('b', {}, t.name), h('small', {}, `${save.trails + 1}つめの旅・${t.pos} / ${t.layers.length} 歩`)), h('button', { class: 'rb', 'aria-label': '旅のヘルプ', onclick: () => helpCenter('旅') }, icon('help'))),
    h('div', { class: 'mb' }, away, card, h('div', { class: 'mf' }, h('button', { onclick: () => { const L = open([dailyBox(), btn('とじる', () => L.close())], { mid: true }); } }, 'おねがい', left ? h('span', { class: 'dot' }, left) : ' ✓'), h('button', { class: 'lnk2', onclick: freeMenu }, '練習する'))));
  if (!map) map = new WorldMap(garden, el); map.onaway = v => { away.hidden = !v; };
  const can = reachable(t), n = save.trails, labels = []; sel = can.find(i => save.plays[`t${t.pos}_${i}`]) ?? null; sel = sel === null ? null : [t.pos, sel];
  t.layers.forEach((a, l) => a.forEach((x, i) => {
    const now = l === t.pos && can.includes(i), past = t.path[l] === i, here = past && l === t.pos - 1; if (here || (l < t.pos && !past)) return;
    const e = h('button', { class: `nd ${x.t}${now ? ' now' : past ? ' past' : ' far'}${x.k === 'gate' ? ' gate' : ''}`, 'data-n': l + '_' + i, onclick() { sel = [l, i]; sfx('tap'); info(); } }, h('span', { class: 'art', html: past ? '<svg viewBox="0 0 46 46"><path d="m11 24 9 9 16-19" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>' : ART[x.t] }), h('em', {}, x.k === 'gate' ? '関門' : PUZZLES[x.t].name), past ? null : h('span', { class: 'mk' }, icon(x.k === 'gate' ? 'x' : x.m)), x.k === 'hard' ? h('span', { class: 'hd' }, '難') : x.k === 'odd' ? h('span', { class: 'hd od' }, '超難') : null); pins.append(e); labels.push([e, n, l, i]); }));
  const go = async (l, i) => { const x = t.layers[l][i], pl = save.plays[`t${l}_${i}`]; if (map.busy) return; map.busy = true; sfx('put'); await map.hop(map.stand, nodeOf(n, l, i)); map.busy = false; if (!mapOn || playing) return; play({ slot: `t${l}_${i}`, type: x.t, d: x.d, mode: x.k, seed: x.s, mat: x.m, node: i, odd: !!x.o, cont: !!pl }); };
  const info = () => {
    pins.querySelectorAll('.nd').forEach(e => e.setAttribute('aria-pressed', String(!!sel && e.dataset.n === sel.join('_')))); let c;
    if (!sel) c = h('div', { class: 'tcard ask' }, h('span', { class: 'gf', html: pota('smile') }), h('p', {}, t.pos === 0 ? 'どちらの道から行く？ 光っている場所をタップしてね。' : t.pos === t.layers.length - 1 ? 'いよいよ関門！ こえると宝箱だよ。' : 'つぎはどっちに進もう？'));
    else { const [l, i] = sel, x = t.layers[l][i], now = l === t.pos && can.includes(i), pl = save.plays[`t${l}_${i}`], rs = pl ? rulesOf(x.t, pl.p) : now && x.t !== 'koto' ? preview(x.t, x.d, x.s, !!x.o) : [], P = PUZZLES[x.t]; c = h('div', { class: 'tcard' }, h('div', { class: 'tt' }, h('b', {}, P.name, now ? ` Lv${Math.floor((pl || x).d) + 1}` : ''), h('span', { class: 'k ' + x.k }, E.MODES[x.k].name), now ? h('span', { class: 'rw' }, icon(x.m), '+' + E.reward((pl || x).d, x.k, pl ? pl.hints + (pl.miss || 0) : 0)) : null), h('p', { class: 'sub' }, P.desc), rs.length ? h('div', { class: 'tags' }, rs.map(r => h('span', {}, r.name))) : null, x.k === 'gate' ? h('div', { class: 'sub' }, '宝箱の中身', cost(chest(save.trails))) : null, now ? btn(pl ? 'つづきから' : 'この道へ進む', () => go(l, i)) : h('p', { class: 'sub' }, t.path[l] === i ? 'もう通ってきた場所です。' : l > t.pos ? 'もっと先の場所です。' : 'いまの道からは行けません。')); }
    card.replaceChildren(c); map.setPad(el.querySelector('.mb').offsetHeight - 10);
  };
  map.show(t, n, can, save.road, NCOL, phase(), labels); info(); map.center(!map.seen || map.seen !== n + '_' + t.pos ? !map.seen : true); map.start();
  const key = n + '_' + t.pos; if (map.seen && map.seen !== key) map.center(); map.seen = key;
  if (!save.seen.map3) { save.seen.map3 = save.seen.trail = 1; store(); talk([{ t: 'ここが旅の地図。ずっと奥まで、ひと続きの道だよ。指でなぞると見わたせるんだ。' }, { t: '光っている場所が、つぎに行けるところ。タップして選んでね。', at: '.nd.now' }, '「難」や「超難」の道は手ごわいけど、もらえる素材が多いよ。関門をこえると宝箱と、新しいパズルが待ってる！']).then(() => next()); } else setTimeout(next, 300);
}
function closeMap() { if (!mapOn) return; mapOn = false; map.stop(); $('#map').hidden = true; app.classList.remove('mapm'); }
function leaveMap() { closeMap(); garden.setPhase(phase()); garden.start(); garden.resize(); drawTop(); drawNav(); setTimeout(home, 250); }
function freeMenu() {
  const body = h('div', { style: 'display:grid;gap:12px' }), L = open([head('練習する', () => L.close()), body]);
  const draw = () => body.replaceChildren(h('div', { class: 'seg', role: 'group', 'aria-label': '難しさ' }, ['easy', 'normal', 'hard', 'odd'].map(k => h('button', { 'aria-pressed': String(k === mode), onclick() { mode = k; draw(); } }, E.MODES[k].name))),
    h('div', { class: 'pcs' }, E.TYPES.filter(t => save.open.includes(t) && (mode !== 'odd' || E.ODD.includes(t))).map(t => { const P = PUZZLES[t], c = save.plays[t], d = c ? c.d : E.targetD(save.skill[t], mode, save.opt.base); return h('button', { class: 'pc ' + t, onclick() { L.close(); play({ slot: t, type: t, d, mode, mat: P.mat, free: true, odd: mode === 'odd' }); } }, h('span', { class: 'art', html: ART[t] }), h('span', { class: 'g' }, icon(P.mat), '+' + freeR(E.reward(d, c ? c.mode : mode, c ? c.hints + (c.miss || 0) : 0))), c ? h('span', { class: 'cont' }, 'つづきから') : null, h('b', {}, P.name, ' ', h('small', {}, 'Lv' + (Math.floor(d) + 1))), h('small', {}, P.desc)); })), h('p', { class: 'sub' }, mode === 'odd' && !save.open.some(t => E.ODD.includes(t)) ? '超難問になるパズルには、旅を進めると出会えます。' : save.open.length < E.TYPES.length ? `旅を進めると、あと${E.TYPES.length - save.open.length}種類のパズルに出会えます。` : '')); draw();
}
const freeR = v => Math.max(1, Math.round(v * 0.6));

// ---- パズル画面 ----
let playing = null, token = 0;
// o = {slot, type, d, mode, seed, mat, node, free} または {tut:true, type, then}
async function play(o) {
  const my = ++token, el = $('#puzzle'), type = o.type; hush(); $('#toast').classList.remove('on'); if (tray) closeTray(); hideBar(); garden.stop(); if (mapOn) { map.stop(); garden.over = map; } app.classList.add('inp'); el.hidden = false; el.dataset.t = type; playing = { type };
  if (!o.tut && !o.dbg && !save.seen['t_' + type]) { save.seen['t_' + type] = 1; store(); if (!save.skill[type].n) o = { tut: true, type, then: o }; }
  let c = o.tut || o.dbg ? null : save.plays[o.slot]; const P = PUZZLES[type], title = h('b', {}), info = h('small', {}), rules = h('div', { class: 'rules', onclick: () => rules.classList.toggle('mini') }), coach = h('div', { class: 'coach', hidden: true }), area = h('div', { class: 'pb' }, h('div', { class: 'load' }, h('span', { class: 'gf', html: pota('think') }), '問題をつくっています…')), tools = h('div', { class: 'pt-tools' });
  const act = (ic, t, f) => h('button', { onclick: f }, icon(ic), t); let ui = null, won = false, ro = null, si = 0;
  const touch = () => { const n = Date.now(); if (c) c.sec += Math.min(60, (n - playing.at) / 1000); playing.at = n; };
  const keep = () => { if (won || !c || !ui) return; if (o.tut) return teach(); touch(); c.st = ui.state(); store(); };
  const foot = h('div', { class: 'pf' }, act('undo', 'もどす', () => { if (!ui || won) return; if (ui.undo() === false) toast('これ以上もどせません'); else sfx('mark'); keep(); }), act('redo', '最初から', () => ui && !won && ask('最初からやり直しますか？', 'この問題の盤面を、はじめの状態に戻します。', 'やり直す', () => { ui.restart(); keep(); })),
    o.tut ? act('skip', '練習をとばす', () => leave(true)) : act('bulb', 'ヒント', () => { if (!ui || won) return; const m = ui.hint(); if (m === false) return; if (!m.free) c.hints++; sfx('hint'); toast(m.t || m, 4200); keep(); }),
    o.dbg ? act('skip', '答えを見る', () => { if (ui && !won) ui.solve(); }) : o.tut ? null : act('skip', 'べつの問題', () => ui && !won && ask('べつの問題にしますか？', '少しやさしい問題になります。', 'かえる', () => { E.giveUp(save.skill[type]); delete save.plays[o.slot]; if (o.node != null) { const x = save.trail.layers[save.trail.pos][o.node]; x.d = o.d = Math.max(0, x.d - 1.5); x.s = o.seed = (Math.random() * 2 ** 31) | 0; } else { o.d = Math.max(0, o.d - 1.5); o.seed = null; } store(); playing.close(true); play({ ...o, cont: false }); })));
  playing.close = (again, toGarden) => { keep(); ro?.disconnect(); ui?.destroy?.(); token++; if (!again) { el.hidden = true; el.replaceChildren(); app.classList.remove('inp'); playing = null; if (o.dbg || o.then?.dbg) { leaveMap(); debugMenu(); } else if (mapOn && !toGarden) trailMap(); else leaveMap(); } };
  playing.keep = keep; const leave = skip => { playing.close(true); if (o.then) play(o.then); else playing.close(); };
  const help = () => { const L = open([h('h2', {}, P.name + 'のあそびかた'), rulesOf(type, c.p).map(r => h('div', { class: 'exam' }, r.fig ? h('div', { class: 'fig', html: r.fig }) : null, rcard(r))), h('ul', { class: 'how' }, UI[type].help(c.p).map(t => h('li', {}, t))), h('div', { class: 'row fill' }, o.tut ? null : btn('練習問題', () => { L.close(); playing.close(true); play({ tut: true, type, then: o }); }, 'sec'), btn('とじる', () => L.close()))], { mid: true }); };
  el.replaceChildren(h('div', { class: 'ph' }, h('button', { class: 'rb', 'aria-label': '庭へもどる', onclick: () => playing.close() }, icon('back')), h('div', {}, title, info), h('button', { class: 'rb', 'aria-label': 'あそびかた', onclick: () => c && help() }, icon('help'))), rules, coach, area, tools, foot);
  title.textContent = P.name; let steps = null;
  if (o.tut) { const T = tutorial(type); steps = T.steps; c = { p: T.p, st: null, hints: 0, miss: 0, sec: 0, d: 0 }; }
  else if (!c) {
    try { const skip = type === 'koto' && !o.dbg ? save.koto : []; const p = await make(type, o.d, o.seed ?? (Math.random() * 2 ** 32) >>> 0, { skip, odd: !!o.odd, id: o.id }); if (my !== token) return; c = { type, d: o.d, mode: o.mode, mat: o.mat, node: o.node, free: !!o.free, p, st: null, hints: 0, miss: 0, sec: 0 }; if (!o.dbg) { save.plays[o.slot] = c; store(); } }
    catch (e) { console.error(e); if (my === token) area.replaceChildren(h('p', {}, '問題をつくれませんでした。もどって、もう一度ためしてください。')); return; }
  }
  playing.at = Date.now(); title.textContent = o.tut ? P.name + 'の練習' : `${P.name} ${o.id != null ? '面' + (o.id + 1) : 'Lv' + (Math.floor(c.d) + 1)}`; { const rs = o.tut ? [] : rulesOf(type, c.p); rules.replaceChildren(...rs.map(rcard)); rules.classList.toggle('mini', rs.length > 2 || (rs.length > 1 && innerHeight < 720)); }
  area.replaceChildren(); area.classList.toggle('scroll', !!UI[type].scroll);
  const fit = () => { if (!area.clientHeight) return; const [w, hh, dir] = UI[type].size(c.p, area.clientWidth - 22, area.clientHeight - 24), s = Math.floor(Math.min((area.clientWidth - 22) / w, (area.clientHeight - 24) / hh, type === 'sort' ? 58 : UI[type].cap?.(c.p) || 76) * 2) / 2; area.dataset.dir = dir || ''; area.style.setProperty('--c', Math.max(16, s) + 'px'); };
  // 練習: 光らせて、条件を満たしたら次へ
  function teach() { if (!steps || won || !ui) return; while (steps[si]?.until?.(ui.state())) si++; const s = steps[si]; el.querySelectorAll('.ring').forEach(e => e.classList.remove('ring')); if (!s) { coach.querySelector('p').textContent = 'いい感じ！ のこりも同じように進めよう。'; coach.querySelector('button')?.remove(); return; } const last = !steps.slice(si + 1).length; s.at?.forEach(q => el.querySelectorAll(q).forEach(e => e.classList.add('ring'))); coach.hidden = false; coach.replaceChildren(h('span', { class: 'gf', html: pota(si ? 'joy' : 'smile') }), h('p', {}, s.t), s.until || last ? '' : h('button', { class: 'nx', onclick() { si++; sfx('tap'); teach(); } }, 'つぎへ')); }
  let early = false;
  const win = () => {
    if (!ui) { early = true; return; } if (won) return; won = true; sfx('win'); buzz([20, 40, 30]);
    if (o.tut) { const first = !save.seen['r_' + type]; if (first) { save.seen['r_' + type] = 1; save.mats[P.mat] += 10; store(); } setTimeout(() => { if (my !== token) return; coach.hidden = true; const L = open([h('span', { class: 'gf bigf', html: pota('joy') }), h('h2', {}, 'ばっちり！'), first ? h('div', { class: 'big' }, icon(P.mat), '+10') : null, h('p', { class: 'sub' }, 'あそびかたは、右上の「？」でいつでも見られます。'), btn(o.then ? '本番へ' : 'とじる', () => { L.close(); leave(); })], { mid: true, lock: true }); }, 900); return; }
    if (o.dbg) { setTimeout(() => { if (my !== token) return; const nx = o.id != null ? o.id < KOTO_N - 1 : c.d < 40, again = x => { L.close(); playing.close(true); Object.assign(DB, x); debugPlay(); }, L = open([h('h2', {}, 'できました'), h('p', { class: 'sub' }, 'デバッグ中なので、記録と素材は変わりません。'), ui.after?.(), h('div', { class: 'row fill' }, btn('もどる', () => { L.close(); playing.close(); }, 'sec'), btn('別の問題', () => again(o.id != null ? { id: Math.floor(Math.random() * KOTO_N) } : { seed: newSeed() }), 'sec')), nx ? btn('つぎのLvへ', () => again(o.id != null ? { id: o.id + 1 } : { d: Math.floor(c.d) + 1, seed: newSeed() })) : null], { mid: true, lock: true }); }, 950); return; }
    touch(); const pen = c.hints + (c.miss || 0), r = c.free ? freeR(E.reward(c.d, c.mode, pen)) : E.reward(c.d, c.mode, pen), before = Math.floor(save.skill[type].r);
    E.gain(save.mats, { [c.mat]: r }); E.updateSkill(save.skill[type], type, c.d, c.mode, c.sec, pen); save.solved++; if (type === 'koto') save.koto = [...save.koto.filter(i => i !== c.p.id), c.p.id].slice(-Math.floor(LEVELS.length * 0.7));
    checkDay(); const x0 = save.mats.x, did = E.dailyProgress(save, type, pen, c.mode, c.free), stars = save.mats.x - x0; let fin = null; delete save.plays[o.slot];
    if (c.node != null) { for (const k in save.plays) if (/^t\d/.test(k)) delete save.plays[k]; fin = advance(save, c.node); } store();
    setTimeout(() => { if (my !== token) return; const L = open([h('h2', {}, c.mode === 'gate' ? '関門をこえました' : c.mode === 'odd' ? '超難問をといた！' : 'できました'), h('div', { class: 'big' }, icon(c.mat), '+' + r), ui.after?.(), h('p', { class: 'sub' }, [c.hints ? `ヒント ${c.hints}回` : '', c.miss ? `ミス ${c.miss}回` : ''].filter(Boolean).join('・') || 'ノーヒント・ノーミスのボーナスつき'), Math.floor(save.skill[type].r) > before ? h('p', {}, h('b', {}, `${P.name}の腕前がLv${Math.floor(save.skill[type].r) + 1}に`)) : null,
      did.length ? h('p', {}, `おねがい達成：${did.map(taskText).join('、')}`) : null, stars ? h('div', { class: 'big', style: 'font-size:1.4rem' }, icon('x'), '+' + stars) : null,
      h('div', { class: 'row fill' }, btn('庭へ', () => { L.close(); if (fin) queue.push({ type: 'trail', ...fin }); playing.close(false, true); }, 'sec'), btn(fin ? '宝箱をあける' : c.free ? 'もう1問' : '旅をつづける', () => { L.close(); if (c.free) { playing.close(true); play({ ...o, d: E.targetD(save.skill[type], o.mode, save.opt.base), seed: null }); } else { if (fin) queue.push({ type: 'trail', ...fin }); mapOn = true; playing.close(); } }))], { mid: true, lock: true }); }, 950);
  };
  ui = UI[type].mount(area, c.p, c.st, { win, toast, sfx, buzz, opt: save.opt, img: k => garden.thumb('a', k), miss: () => { c.miss = (c.miss || 0) + 1; }, info: t => { info.textContent = t; }, change: keep, tools: x => tools.replaceChildren(x) });
  playing.ui = ui; playing.c = c; fit(); if (!o.tut) examples(type, c.p, o.dbg); ro = new ResizeObserver(fit); ro.observe(area); teach(); if (early) win();
}
// はじめて出会う条件は、例の絵つきで紹介する
const dseen = {};
function examples(type, p, dbg) {
  const rs = rulesOf(type, p).filter(r => r.fig && !(dbg ? dseen : save.seen)['k_' + r.key]); if (!rs.length) return; for (const r of rs) (dbg ? dseen : save.seen)['k_' + r.key] = 1; store();
  const L = open([h('span', { class: 'gf', html: pota('think') }), h('h2', {}, 'はじめての条件だよ'), rs.map(r => h('div', { class: 'exam' }, h('div', { class: 'fig', html: r.fig }), rcard(r))), h('p', { class: 'sub' }, '右上の「？」で、いつでも見直せます。'), btn('わかった', () => L.close())], { mid: true });
}
// ---- デバッグ: 全パズルの全レベルを、記録を変えずに遊ぶ ----
const KOTO_N = LEVELS.length, newSeed = () => Math.floor(Math.random() * 1e6), DB = { type: 'pipes', d: 0, odd: false, seed: 1, id: 0 };
function debugPlay() { const k = DB.type === 'koto'; play({ dbg: true, slot: 'dbg', type: DB.type, d: k ? 0 : DB.d, mode: 'normal', mat: 'w', free: true, seed: DB.seed, odd: DB.odd && E.ODD.includes(DB.type), id: k ? DB.id : null }); }
function debugMenu() {
  const body = h('div', { style: 'display:grid;gap:12px' }), L = open([head('デバッグ', () => L.close()), h('p', { class: 'sub' }, 'まだ出会っていないパズルも、全レベル遊べます。記録・素材・腕前は変わりません。'), body]);
  const draw = () => {
    const k = DB.type === 'koto', key = k ? 'id' : 'd', max = k ? KOTO_N - 1 : 40, can = E.ODD.includes(DB.type), val = h('b', { class: 'dval' }), rs = h('div', { class: 'tags' }), num = h('input', { type: 'number', inputmode: 'numeric', min: 0, max: 999999, value: DB.seed, 'aria-label': '問題番号', onchange: e => { DB.seed = Math.max(0, Math.min(999999, Math.floor(+e.target.value) || 0)); show(); } });
    const show = () => { val.textContent = k ? `${DB.id + 1}面 / ${KOTO_N}` : `Lv${DB.d + 1} / 41`; range.value = DB[key]; num.value = DB.seed; const l = k ? [] : preview(DB.type, DB.d, DB.seed, DB.odd && can); rs.replaceChildren(...(l.length ? l.map(x => h('span', {}, x.name)) : [h('small', { class: 'sub' }, k ? '数が大きいほど難しくなります' : '特別な条件なし')])); };
    const range = h('input', { type: 'range', min: 0, max, value: DB[key], 'aria-label': k ? '面' : 'レベル', oninput: e => { DB[key] = +e.target.value; show(); } }), step = v => h('button', { class: 'dstep', 'aria-label': (v > 0 ? '+' : '') + v, onclick() { DB[key] = Math.max(0, Math.min(max, DB[key] + v)); show(); } }, (v > 0 ? '+' : '−') + Math.abs(v));
    body.replaceChildren(...[h('div', { class: 'dts' }, E.TYPES.map(t => h('button', { class: 'dt', 'aria-pressed': String(t === DB.type), onclick() { DB.type = t; draw(); } }, h('span', { class: 'nd ' + t }, h('span', { class: 'art', html: ART[t] })), PUZZLES[t].name))),
      h('div', { class: 'opt col' }, h('div', { class: 'dlv' }, val, h('span', {}, step(-10), step(-1), step(1), step(10))), range, rs),
      can ? h('div', { class: 'opt' }, h('div', {}, h('b', {}, '超難問にする'), h('small', {}, 'しくみを強制的に組み合わせます')), h('button', { class: 'sw2', role: 'switch', 'aria-label': '超難問にする', 'aria-checked': String(DB.odd), onclick() { DB.odd = !DB.odd; draw(); } }, h('i'))) : null,
      k ? null : h('div', { class: 'opt' }, h('div', {}, h('b', {}, '問題番号'), h('small', {}, '同じ番号・同じLvなら、同じ問題が出ます')), h('span', { class: 'dnum' }, num, h('button', { class: 'dstep', onclick() { DB.seed = newSeed(); show(); } }, 'ランダム'))),
      h('div', { class: 'row fill' }, btn('練習問題', () => { L.close(); while (layers.length) layers.at(-1).close(); play({ tut: true, type: DB.type, then: { dbg: true, slot: 'dbg', type: DB.type, d: DB.d, mode: 'normal', mat: 'w', free: true, seed: DB.seed, odd: DB.odd && can, id: k ? DB.id : null } }); }, 'sec'), btn('このLvで遊ぶ', () => { L.close(); while (layers.length) layers.at(-1).close(); debugPlay(); }))].filter(Boolean));
    show();
  }; draw();
}
// 庭へ戻ったとき: 案内の続き → お知らせ
function home() { if (playing || layers.length || mapOn) return; if (save.intro === 1 && save.solved > 0) { save.intro = 2; store(); talk([{ t: 'おつかれさま！ 素材が手に入ったね。', m: 'joy' }, { t: '「かざる」から飾りをえらんで、島に置いてみよう。', at: '#nav button:last-child' }]).then(next); return; } next(); }
function advice() {
  const g = G(), o = [], half = (LAND[g.land] - 1) / 2, cap = LAND[g.land] ** 2, used = Object.keys(g.cells).length, lv = lvNow(), left = save.daily.tasks.filter(t => t.have < t.need);
  const buy = ITEMS.filter(i => E.itemOpen(save, i) && E.canPay(save.mats, i.cost)).sort((a, b) => b.beauty - a.beauty)[0], sc = SCENES.find(s => !save.scenes.includes(s.id) && [s.a, s.b].every(k => E.itemOpen(save, ITEM[k])));
  if (g.land < 3 && used > cap * 0.7) o.push(E.canPay(save.mats, E.landCost(save.cur, g.land + 1)) ? { t: '庭がにぎやかになってきたね。「かざる」の「開拓」で、土地をひろげられるよ！', at: '#nav button:last-child' } : '庭がせまくなってきたね。素材をためて「開拓」しよう。');
  if (buy && used < cap) o.push({ t: `いまの素材で「${buy.name}」が置けるよ。景観がぐっと上がりそう。`, at: '#nav button:last-child' });
  if (lv < MAX_LV) o.push(`あと景観${levelNeed(save.cur, lv + 1) - E.beauty(g)}で、庭がLv${lv + 1}になるよ。`);
  if (sc) o.push(`「${ITEM[sc.a].name}」のとなりに、何か似合う物を置くと「風景」が見つかるかも。`); if (left.length) o.push({ t: `今日のおねがいは「${taskText(left[0])}」が残っているよ。`, at: '#nav .main' });
  if (save.opt.base !== 'top') o.push({ t: 'パズルが物足りなかったら、設定の「難しさ」を上げてみて。', at: '#side .rb' }); return o.slice(0, 3);
}
async function intro() {
  if (save.intro) return; const fresh = !save.solved && G() && !Object.keys(save.gardens[0].cells).length;
  if (!fresh) { save.intro = 3; store(); await talk([{ t: 'はじめまして！ ぼくは「ぽた」。今日からきみの案内役だよ。', m: 'joy' }, { t: 'パズルは「旅」になったんだ。分かれ道を選んで進むと、新しいパズルに出会えるよ。', at: '#nav .main' }, '分からないことがあったら、左下のぼくか「？」をタップしてね。']); return; }
  const a = await talk([{ t: 'はじめまして！ ぼくは「ぽた」。このかわいた島の、最後のひとしずく。', m: 'smile' }, 'パズルを解いて素材を集めて、いっしょにこの島をきれいな庭にしてほしいんだ。', { t: 'ところで、パズルは得意？ 問題の難しさを合わせるね。', m: 'think', pick: [['はじめて・ひさしぶり', 0], ['けっこう好き', 1.5], ['むずかしいのが好き', 4]] }]);
  for (const t of E.TYPES) save.skill[t].r = Math.max(save.skill[t].r, a || 0); save.trail = null; ensureTrail(save); save.intro = 1; store(); if (!playing) await talk([{ t: 'わかった！ それじゃあ、さっそく旅に出よう。', m: 'joy', at: '#nav .main' }]);
}

// ---- 図鑑・設定 ----
function zukan() {
  hideBar(); let tab = 'scene'; const body = h('div', { style: 'display:grid;gap:12px' }), L = open([head('図鑑', () => L.close()), body]);
  const draw = () => body.replaceChildren(h('div', { class: 'seg' }, [['scene', '風景'], ['animal', '動物'], ['stat', '記録']].map(([k, n]) => h('button', { 'aria-pressed': String(k === tab), onclick() { tab = k; draw(); } }, n))),
    ...(tab === 'scene' ? [h('p', { class: 'sub' }, `相性のいい飾りをとなりどうしに置くと見つかります（${save.scenes.length} / ${SCENES.length}）`), h('div', { class: 'two' }, SCENES.filter(s => E.gardenOpen(save, Math.max(ITEM[s.a].g, ITEM[s.b].g))).map(s => { const ok = save.scenes.includes(s.id); return h('div', { class: 'sc' + (ok ? '' : ' no') }, img('i', s.a), img('i', s.b, ok ? '' : 'hid'), h('div', {}, ok ? s.name : `${ITEM[s.a].name} と…？`)); }))]
      : tab === 'animal' ? [h('div', { class: 'two' }, ANIMALS.map(a => { const ok = save.best[a.g] >= a.lv; return h('div', { class: 'sc' + (ok ? '' : ' no') }, img('a', a.id, ok ? '' : 'hid'), h('div', {}, ok ? a.name : E.gardenOpen(save, a.g) ? `${GARDENS[a.g].name} Lv${a.lv}` : '？？？')); }))]
        : [h('div', { class: 'stats' }, [['庭をひらいた日', save.days + '日'], ['解いたパズル', save.solved + '問'], ...E.TYPES.map(t => [`${PUZZLES[t].name}の腕前`, 'Lv' + (Math.floor(save.skill[t].r) + 1)]), ['見つけた風景', `${save.scenes.length} / ${SCENES.length}`], ['庭レベルの合計', `${save.best.reduce((a, b) => a + b)} / ${MAX_LV * 5}`]].flatMap(([a, b]) => [h('span', {}, a), h('b', {}, b)]))])); draw();
}
const enc = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)).reduce((a, b) => (a.push(b), a), [])));
const dec = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0))));
function settings() {
  const O = save.opt, seg = (k, list, f) => { const box = h('div', { class: 'seg' }); const draw = () => box.replaceChildren(...list.map(([v, t]) => h('button', { 'aria-pressed': String(O[k] === v), onclick() { O[k] = v; store(); f?.(); sfx('tap'); draw(); } }, t))); draw(); return box; };
  const row = (t, note, c) => h('div', { class: 'opt' }, h('div', {}, h('b', {}, t), note ? h('small', {}, note) : null), c), sw = (k, t, note, f) => { const b = h('button', { class: 'sw2', role: 'switch', 'aria-label': t, 'aria-checked': String(O[k]), onclick() { O[k] = !O[k]; b.setAttribute('aria-checked', String(O[k])); setOpt(); store(); f?.(); sfx('tap'); } }, h('i')); return row(t, note, b); };
  const ta = h('textarea', { 'aria-label': 'ひきつぎコード', placeholder: 'ひきつぎコードをここに貼り付け' });
  const redo = () => { if (save.trail) for (const [i, x] of (save.trail.layers[save.trail.pos] || []).entries()) if (!save.plays[`t${save.trail.pos}_${i}`]) x.d = null; ensureTrail(save); store(); };
  const L = open([head('設定', () => L.close()), h('div', { class: 'opts' }, h('div', { class: 'opt col' }, h('div', {}, h('b', {}, '難しさ'), h('small', {}, '自動調整の基準を上げ下げします。難しいほど素材も増えます。')), seg('base', Object.entries(E.BASE).map(([k, v]) => [k, v[0]]), redo)),
    sw('se', '効果音'), sw('bgm', '環境音', 'ゆったりした音を流します'), sw('vib', '振動', '対応した端末だけ'), sw('talk', 'ぽたの姿を出す', '庭の左下にいる案内役', () => app.classList.toggle('nopota', !O.talk)), sw('autox', '花壇の自動×', '植えられないマスに×を付けます'), sw('sym', '砂の記号', '色を見分けやすくする印'),
    h('div', { class: 'opt col' }, h('div', {}, h('b', {}, '庭の画質'), h('small', {}, '重いときや電池が気になるときは「軽い」')), seg('gfx', [['high', 'きれい'], ['low', '軽い']], () => garden.quality(O.gfx)))),
    btn('ぽたの案内をもう一度きく', () => { L.close(); talk([{ t: '「旅」で分かれ道を選んで、パズルを解くと素材がもらえるよ。', at: '#nav .main' }, { t: 'もらった素材で、島に飾りを置こう。', at: '#nav button:last-child' }, { t: '見つけた風景や動物は「図鑑」にのこるよ。', at: '#nav button:first-child' }, { t: '庭のレベルはここ。タップすると、ほかの庭へも行けるよ。', at: '.gname' }]); }, 'sec'),
    h('h3', {}, '記録のひきつぎ'), h('p', { class: 'sub' }, '記録はこの端末のブラウザの中だけに保存されます。機種変更の前や、ときどきの控えとして、コードをコピーしておくと安心です。'), ta,
    h('div', { class: 'row fill' }, btn('コードを出す', async () => { ta.value = enc({ ...save, plays: {} }); ta.select(); try { await navigator.clipboard.writeText(ta.value); toast('コピーしました'); } catch { toast('コードを長押ししてコピーしてください'); } }, 'sec'),
      btn('読みこむ', () => { let s; try { s = normalize(dec(ta.value)); } catch { return toast('コードを読みとれませんでした'); } ask('記録を置きかえますか？', `いまの記録は消えて、コードの記録（${s.days}日・${s.solved}問）になります。`, '置きかえる', () => { save = s; checkDay(); ensureTrail(save); store(); setOpt(); garden.quality(save.opt.gfx); L.close(); showGarden(); toast('読みこみました'); }); }, 'sec')), h('button', { class: 'lnk', onclick() { L.close(); debugMenu(); } }, 'デバッグ（全レベルを遊ぶ）')]);
}
function helpCenter(openAt) {
  const D = (t, ...c) => h('details', { open: t === openAt }, h('summary', {}, t), h('div', {}, c)), p = t => h('p', {}, t);
  const L = open([head('ヘルプ', () => L.close()), h('div', { class: 'helps' },
    D('旅', p('分かれ道を選びながら、下から上へ進みます。1か所のパズルを解くと1歩進み、つぎの行き先を選べます。'), p('地図は指でなぞると前後に動き、2本指で拡大・縮小できます。終えた旅の道も、うしろに残っています。'), p('「難」の道は手ごわいぶん、素材が多め。「関門」をこえると宝箱が開き、新しいパズルに出会えます。'), p('「超難」は、しくみを組み合わせた一番の難問。6つめの旅から、慣れたパズルに現れ、素材は約2倍です。別の道も選べます。'), p('途中でやめても、そのパズルのつづきから再開できます。')),
    D('素材と庭', p('しずく・たね・ひかり・すなは、パズルを解くともらえます。どれがもらえるかは、地図の丸の下の印で分かります。'), p('星のかけらは、おねがい・関門・庭のレベルアップ・風景の発見でもらえます。'), p('飾りはタップすると、動かす・回す・しまうが選べます。しまった飾りは無料で置き直せます。同じ物ばかり置くと、景観は上がりにくくなります。'), p('庭がLv7になると、つぎの庭へ行けます。')),
    D('難しさとヒント', p('難しさは、解いた速さとヒントやミスの数で、パズルごとに自動で変わります。設定の「難しさ」で基準を動かせます。'), p('ヒントは何度でも使えます。ノーヒント・ノーミスだと素材が2割増えます。'), p('行きづまったら「べつの問題」で、少しやさしい問題に変えられます。')),
    h('h3', {}, 'パズルのあそびかた'), E.TYPES.map(t => save.open.includes(t) ? D(PUZZLES[t].name, h('ul', { class: 'how' }, UI[t].help(tutorial(t).p).map(x => h('li', {}, x))), btn('練習問題をとく', () => { L.close(); while (layers.length) layers.at(-1).close(); play({ tut: true, type: t }); }, 'sec')) : null), save.open.length < E.TYPES.length ? h('div', { class: 'lockd' }, `あと${E.TYPES.length - save.open.length}種類のパズルに、旅の先で出会えます`) : null,
    D('長く遊ぶために', p('記録は、このブラウザの中だけに保存されます。設定の「ひきつぎコード」をときどき控えておくと安心です。')))]);
}

// ---- はじまり ----
try {
  garden = new Garden($('#stage'), { tile: onTile, item: onItem, pet: onPet });
  checkDay(); ensureTrail(save); store(); setOpt(); app.classList.toggle('nopota', !save.opt.talk); showGarden(); garden.quality(save.opt.gfx); garden.fit(); garden.start(); $('#boot').remove(); setTimeout(() => intro().then(next), 400);
} catch (e) { console.error(e); $('#boot').textContent = '3D表示をはじめられませんでした。ブラウザを新しくして、もう一度ひらいてください。'; }
addEventListener('pointerdown', unlock);
// iPhoneの「ダブルタップで拡大」「ピンチで画面拡大」を止める。2回目のタップは自前で押したことにする
{ let last = 0; const edit = e => e.target.closest?.('textarea,input');
  document.addEventListener('touchend', e => { const n = Date.now(), quick = n - last < 400; last = n; if (!quick || edit(e) || !e.cancelable) return; e.preventDefault(); const t = e.changedTouches[0], b = document.elementFromPoint(t.clientX, t.clientY)?.closest('button,summary,.guide'); if (b && b.contains(e.target) || b === e.target) b.click(); }, { passive: false });
  document.addEventListener('dblclick', e => { if (!edit(e)) e.preventDefault(); }); for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, e => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false }); } addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden) playing?.keep?.(); else { if (playing) playing.at = Date.now(); if (checkDay()) next(); if (!playing && !mapOn && garden && save.time === 'auto' && app.dataset.phase !== phase()) { app.dataset.phase = phase(); garden.setPhase(phase()); } } });
// 端末の「戻る」で画面を1つ閉じる
try { history.pushState(1, ''); addEventListener('popstate', () => { const top = layers.at(-1); if (talking()) { hush(); history.pushState(1, ''); return; } if (top || playing || mapOn || tray) { if (top) { if (!top.lock) top.close(); } else if (playing) playing.close(); else if (mapOn) leaveMap(); else closeTray(); history.pushState(1, ''); } else history.back(); }); } catch {}
navigator.storage?.persist?.().catch?.(() => {});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) { const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !playing) location.reload(); }); navigator.serviceWorker.register('sw.js').catch(() => {}); }
if (new URLSearchParams(location.search).has('debug')) window.dbg = { get map() { return map; }, get mapOn() { return mapOn; }, get save() { return save; }, garden, store, showGarden, play, trailMap, hush, helpCenter, get playing() { return playing; }, next, queue };
