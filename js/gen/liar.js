// うそつきさがし: 発言だけから正体を決める。全通りを調べて、答えが1つの問題だけ出す。
// 役: 1=正直 0=うそつき 2=きまぐれ（2つの発言の片方だけ本当）
export const sizeFor = d => d < 3 ? 3 : d < 8 ? 4 : d < 16 ? 5 : d < 26 ? 6 : 7;
export const pickRules = d => ({ whim: d >= 11, two: d >= 11, known: d >= 5 && d < 11 });
export function truth(st, r) {
  const n = r.length, cnt = r.filter(v => v === 0).length;
  switch (st.k) {
    case 'is': return r[st.a] === st.v;
    case 'same': return r[st.a] === r[st.b];
    case 'diff': return r[st.a] !== r[st.b];
    case 'count': return cnt === st.v;
    case 'least': return cnt >= st.v;
    case 'either': return r[st.a] === 0 || r[st.b] === 0;
    case 'both': return r[st.a] === 1 && r[st.b] === 1;
    case 'if': return r[st.a] !== 1 || r[st.b] === 0;
  }
}
export function say(st, name) {
  const A = st.a == null ? '' : name(st.a), B = st.b == null ? '' : name(st.b), role = ['うそつき', '正直者', 'きまぐれ'];
  return { is: () => `${A}は${role[st.v]}だよ`, same: () => `${A}と${B}は同じなかま`, diff: () => `${A}と${B}はちがうなかま`, count: () => `うそつきはちょうど${st.v}匹`, least: () => `うそつきは${st.v}匹以上いる`, either: () => `${A}か${B}の少なくとも一方はうそつき`, both: () => `${A}も${B}も正直者`, if: () => `もし${A}が正直者なら、${B}はうそつき` }[st.k]();
}
const fits = (p, r) => p.says.every((ss, i) => { const t = ss.filter(s => truth(s, r)).length; return r[i] === 1 ? t === ss.length : r[i] === 0 ? t === 0 : t === 1; });
export function worlds(n, whim) {
  const o = []; for (let b = 0; b < 1 << n; b++) { const r = Array.from({ length: n }, (_, i) => b >> i & 1); if (!whim) o.push(r); else for (let w = 0; w < n; w++) if (!(b >> w & 1)) { const q = r.slice(); q[w] = 2; o.push(q); } } return o;
}
export const answers = p => worlds(p.n, p.rules.whim).filter(r => (p.count == null || r.filter(v => v === 0).length === p.count) && fits(p, r));
function statement(i, r, want, kinds, rng, rules) {
  const n = r.length;
  for (let t = 0; t < 60; t++) {
    const o = rng.shuffle([...Array(n).keys()].filter(j => j !== i)), k = rng.pick(kinds); let s;
    if (k === 'is') s = { k, a: o[0], v: rules.whim && rng() < 0.3 ? 2 : rng.int(2) };
    else if (k === 'count' || k === 'least') s = { k, v: 1 + rng.int(Math.max(2, n - 2)) };
    else s = { k, a: rng() < 0.18 ? i : o[0], b: o[1] };
    if (truth(s, r) === want) return s;
  }
  return null;
}
export function generate(d, rng) {
  const rules = pickRules(d), n = sizeFor(d), W = worlds(n, rules.whim);
  const kinds = d < 2 ? ['is', 'is', 'same', 'diff'] : d < 8 ? ['is', 'same', 'diff', 'either', 'count'] : ['is', 'same', 'diff', 'either', 'count', 'least', 'both', 'if'];
  let best = null;
  for (let t = 0; t < 1500; t++) {
    const sol = rng.pick(W); const liars = sol.filter(v => v === 0).length; if (!liars || liars === n) continue;
    const says = sol.map((role, i) => { const f = rules.two ? (role === 2 ? rng.shuffle([true, false]) : [role === 1, role === 1]) : [role === 1]; return f.map(w => statement(i, sol, w, kinds, rng, rules)); });
    if (says.some(s => s.some(x => !x) || (s[1] && JSON.stringify(s[0]) === JSON.stringify(s[1])))) continue;
    const p = { n, sol, says, rules, count: rules.known ? liars : null }; if (answers(p).length !== 1) continue;
    const all = says.flat(), hard = all.filter(s => s.k !== 'is').length + new Set(all.map(s => s.k)).size;
    if (!best || hard > best.hard) best = { ...p, hard }; if (++generate.k % 4 === 0) break;
  }
  return best || generate(Math.max(0, d - 3), rng);
}
generate.k = 0;
