import { makeRng } from './rng.js';
import { GEN } from './gen/index.js';
onmessage = async e => { const { id, type, d, seed, opt } = e.data; try { postMessage({ id, puzzle: await GEN[type].generate(d, makeRng(seed), opt) }); } catch (x) { postMessage({ id, error: String(x) }); } };
