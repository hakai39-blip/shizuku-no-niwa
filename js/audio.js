// 効果音はすべてその場で合成
let ctx = null, on = true, vib = true, bgm = false, timer = 0;
export function setSound(o) { on = o.se; vib = o.vib; bgm = o.bgm; music(); }
// 環境音: ゆっくりした五音音階をときどき鳴らす
function music() { clearTimeout(timer); if (!bgm) return; const go = () => { if (!bgm) return; if (ctx?.state === 'running' && !document.hidden) { const n = [0, 1, 2, 3, 4, 5][Math.floor(Math.random() * 6)]; tone(SC[n] / 2, 0, 2.6, 0.035); if (Math.random() < 0.45) tone(SC[(n + 2) % 6] / 2, 0.35, 2.4, 0.025); if (Math.random() < 0.2) tone(SC[0] / 4, 0, 4, 0.04, 'triangle'); } timer = setTimeout(go, 900 + Math.random() * 1700); }; timer = setTimeout(go, 300); }
export function unlock() { try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch {} }
const SC = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1568];
function tone(f, at, len, vol, type = 'sine', to) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + 0.02);
}
const S = {
  tap: () => tone(620, 0, 0.09, 0.09, 'triangle', 480), mark: () => tone(360, 0, 0.05, 0.05, 'triangle'),
  put: () => { tone(SC[2], 0, 0.18, 0.1); tone(SC[4], 0.05, 0.22, 0.08); }, no: () => tone(210, 0, 0.14, 0.08, 'triangle', 160),
  pour: () => { for (let i = 0; i < 5; i++) tone(900 + Math.random() * 500, i * 0.035, 0.05, 0.03, 'triangle'); }, jar: () => { tone(SC[4], 0, 0.3, 0.09); tone(SC[6], 0.08, 0.35, 0.08); },
  hint: () => { tone(SC[3], 0, 0.2, 0.08); tone(SC[5], 0.1, 0.3, 0.08); }, win: () => [0, 2, 4, 5, 7].forEach((n, i) => { tone(SC[n], i * 0.09, 0.55, 0.1); tone(SC[n] / 2, i * 0.09, 0.5, 0.05, 'triangle'); }),
  level: () => [0, 2, 3, 5, 7, 8].forEach((n, i) => tone(SC[n], i * 0.11, 0.8, 0.1)), pet: () => { tone(980, 0, 0.09, 0.08, 'sine', 1300); tone(1200, 0.11, 0.12, 0.08, 'sine', 1600); },
};
export function sfx(k) { if (!on || !ctx || ctx.state !== 'running') return; try { S[k](); } catch {} }
export const buzz = ms => { if (vib) try { navigator.vibrate?.(ms); } catch {} };
