// 花壇: 各行・各列・各区画に花を1つ、となり合わせ禁止。解は必ず1つで、推理だけで解ける問題に限定。
import { clamp, timer } from '../rng.js';

export const sizeFor = d => clamp(5 + Math.floor(d / 4), 5, 10);

function solutions(n, reg, limit = 2) {
  const out = [], cur = [];
  const go = (r, cols, regs) => {
    if (out.length >= limit) return;
    if (r === n) { out.push(cur.slice()); return; }
    for (let c = 0; c < n; c++) {
      const g = reg[r * n + c];
      if (cols >> c & 1 || regs >> g & 1 || (r && Math.abs(cur[r - 1] - c) < 2)) continue;
      cur[r] = c; go(r + 1, cols | 1 << c, regs | 1 << g);
    }
  };
  go(0, 0, 0);
  return out;
}
export const countSolutions = (n, reg) => solutions(n, reg, 2).length;

const attacks = (n, reg, a, b) => {
  if (a === b) return false;
  const ar = Math.floor(a / n), ac = a % n, br = Math.floor(b / n), bc = b % n;
  return ar === br || ac === bc || (reg[a] === reg[b] && reg[a] >= 0) || (Math.abs(ar - br) < 2 && Math.abs(ac - bc) < 2);
};

// 人間の解き方をまねて採点する。解けなければ null
export function grade(n, reg) {
  const N = n * n, cand = new Uint8Array(N).fill(1), units = [];
  const rows = [], cols = [], regs = [];
  for (let i = 0; i < n; i++) { rows.push([]); cols.push([]); regs.push([]); }
  for (let i = 0; i < N; i++) { rows[Math.floor(i / n)].push(i); cols[i % n].push(i); regs[reg[i]].push(i); }
  units.push(...regs, ...rows, ...cols);
  const doneUnit = new Set(), placed = [];
  let score = 0, tier = 1;
  const live = u => u.filter(i => cand[i]);
  outer: while (placed.length < n) {
    for (const u of units) {
      if (doneUnit.has(u)) continue;
      const l = live(u);
      if (!l.length) return null;
      if (l.length === 1) {
        const q = l[0]; placed.push(q); score += 1;
        for (let i = 0; i < N; i++) if (attacks(n, reg, q, i)) cand[i] = 0;
        doneUnit.add(rows[Math.floor(q / n)]); doneUnit.add(cols[q % n]); doneUnit.add(regs[reg[q]]);
        continue outer;
      }
    }
    for (const u of units) { // どこに置いてもつぶれるマス
      if (doneUnit.has(u)) continue;
      const l = live(u);
      if (l.length > 5) continue;
      let hit = 0;
      for (let i = 0; i < N; i++) if (cand[i] && !l.includes(i) && l.every(q => attacks(n, reg, q, i))) { cand[i] = 0; hit++; }
      if (hit) { score += 1 + l.length; tier = Math.max(tier, 2); continue outer; }
    }
    for (let k = 2; k <= 4; k++) for (const [A, keyB, B] of [
      [regs, i => Math.floor(i / n), rows], [regs, i => i % n, cols],
      [rows, i => reg[i], regs], [cols, i => reg[i], regs]]) {
      // k個の組が k本の列(行・区画)に収まる
      const act = A.filter(u => !doneUnit.has(u)).map(u => ({ u, m: live(u).reduce((m, i) => m | 1 << keyB(i), 0) }));
      const rec = (s, cnt, mask, set) => {
        if (cnt === k) {
          let bits = 0; for (let m = mask; m; m &= m - 1) bits++;
          if (bits !== k) return false;
          let hit = 0;
          for (let b = 0; b < n; b++) if (mask >> b & 1) for (const i of B[b])
            if (cand[i] && !set.some(a => a.u.includes(i))) { cand[i] = 0; hit++; }
          return hit > 0;
        }
        for (let i = s; i < act.length; i++) if (rec(i + 1, cnt + 1, mask | act[i].m, [...set, act[i]])) return true;
        return false;
      };
      if (rec(0, 0, 0, [])) { score += 4 + k * 3; tier = Math.max(tier, k + 1); continue outer; }
    }
    return null;
  }
  return { score, tier };
}

function connectedWithout(n, reg, cell) {
  const g = reg[cell]; let start = -1, total = 0;
  for (let i = 0; i < n * n; i++) if (reg[i] === g && i !== cell) { total++; start = i; }
  if (!total) return false;
  const st = [start], seen = new Set(st);
  while (st.length) for (const j of adj(n, st.pop())) if (j !== cell && reg[j] === g && !seen.has(j)) { seen.add(j); st.push(j); }
  return seen.size === total;
}
const adj = (n, i) => {
  const x = i % n, o = [];
  if (x) o.push(i - 1); if (x < n - 1) o.push(i + 1); if (i >= n) o.push(i - n); if (i < n * n - n) o.push(i + n);
  return o;
};

export function candidate(n, rng) {
  let sol;
  do { sol = rng.shuffle([...Array(n).keys()]); } while (sol.some((c, i) => i && Math.abs(c - sol[i - 1]) < 2));
  const reg = new Array(n * n).fill(-1), front = [];
  const weight = sol.map(() => 0.15 + rng() * rng() * 1.6);
  sol.forEach((c, r) => { reg[r * n + c] = r; });
  let left = n * n - n;
  while (left) {
    front.length = 0;
    let tot = 0;
    for (let i = 0; i < n * n; i++) if (reg[i] < 0) for (const j of adj(n, i)) if (reg[j] >= 0) { tot += weight[reg[j]]; front.push([i, reg[j], tot]); }
    const t = rng() * tot, f = front.find(e => e[2] >= t) || front[front.length - 1];
    reg[f[0]] = f[1]; left--;
  }
  for (let it = 0; it < 80; it++) { // 別解をつぶすように境界を動かす
    const ss = solutions(n, reg, 2);
    if (ss.length < 2) return { n, reg, sol };
    const other = ss.find(s => s.some((c, r) => c !== sol[r]));
    const cells = rng.shuffle(other.map((c, r) => r * n + c).filter((i, r) => i % n !== sol[r]));
    let moved = false;
    for (const i of cells) {
      if (!connectedWithout(n, reg, i)) continue;
      const to = rng.shuffle(adj(n, i).map(j => reg[j]).filter(g => g !== reg[i]));
      if (to.length) { reg[i] = to[0]; moved = true; break; }
    }
    if (!moved) return null;
  }
  return null;
}

export function generate(d, rng) {
  const n = sizeFor(d), pool = [];
  const want = d >= 20 ? 8 : 5;
  const late = timer();
  for (let t = 0; t < 400 && pool.length < want && !late(pool.length ? 700 : 2500); t++) {
    const c = candidate(n, rng); if (!c) continue;
    const g = grade(n, c.reg); if (!g) continue;
    pool.push({ ...c, ...g });
  }
  if (!pool.length) return generate(Math.max(0, d - 4), rng);
  pool.sort((a, b) => a.score - b.score);
  const f = d >= 24 ? 1 : d >= 20 ? 0.5 + (d - 20) / 8 : 0.35 + 0.65 * (d % 4) / 4;
  return pool[Math.round(f * (pool.length - 1))];
}
export { attacks };
