// 問題づくりは別スレッドで。使えない環境ではその場で作る。
import { makeRng } from './rng.js';
let w = null, n = 0; const wait = new Map();
const local = (type, d, seed, opt) => import('./gen/index.js').then(m => m.GEN[type].generate(d, makeRng(seed), opt));
try {
  w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  w.onmessage = e => { const x = wait.get(e.data.id); wait.delete(e.data.id); if (e.data.error) x?.ng(new Error(e.data.error)); else x?.ok(e.data.puzzle); };
  w.onerror = () => { w = null; for (const x of wait.values()) local(...x.a).then(x.ok, x.ng); wait.clear(); };
} catch { w = null; }
export function make(type, d, seed, opt = {}) {
  if (!w) return local(type, d, seed, opt);
  return new Promise((ok, ng) => { const id = ++n; wait.set(id, { ok, ng, a: [type, d, seed, opt] }); w.postMessage({ id, type, d, seed, opt }); });
}
