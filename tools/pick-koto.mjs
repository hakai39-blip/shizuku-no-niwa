// make-koto.mjs の結果を選んで js/gen/koto-levels.js に収録:  node tools/pick-koto.mjs a.json b.json ...
// 解き方のかなめ（欠かせない決まりの組）が同じ面は、よくできた2つだけ残す
import fs from 'node:fs'; const all = process.argv.slice(2).flatMap(f => JSON.parse(fs.readFileSync(f))).sort((a, b) => b.score - a.score), n = new Map();
const uniq = all.filter(l => { const k = l.need.slice().sort().join(), c = n.get(k) || 0; n.set(k, c + 1); return c < 2; });
// 言葉を組み立てるだけの面は入門用に少しだけ。発想の転換（入れかえ・変身・ぽた自身がゴールなど）が要る面を主役にする
const trick = l => Object.values(l.tricks).some(Boolean), one = all2(l => !trick(l) && l.need.length < 2, 8), plain = all2(l => !trick(l) && l.need.length > 1, 40), pick = [...one, ...plain, ...uniq.filter(trick)].sort((a, b) => a.score - b.score);
function all2(f, n) { const g = uniq.filter(f); return g.filter((_, i) => Math.floor(i * n / g.length) !== Math.floor((i - 1) * n / g.length)); }
fs.writeFileSync('js/gen/koto-levels.js', '// 自動生成（tools/make-koto.mjs → pick-koto.mjs）。やさしい順。m = 盤、s = 答えの手順\nexport const LEVELS = [\n' + pick.map(({ m, s }) => JSON.stringify({ m, s })).join(',\n') + '\n];\n');
console.log(all.length, '→', pick.length, '欠かせない決まりの数', [1, 2, 3, 4, 5, 6, 7, 8].map(u => pick.filter(l => l.need.length === u).length).join('/'), ...['swap', 'lose', 'turn', 'self'].map(t => t + pick.filter(l => l.tricks[t]).length));
