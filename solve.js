// Fast drop-in for makefun-diff 1.0.0: Myers greedy search with make.fun's
// tie-break (a deletion wins when it reaches at least as far as an insertion),
// over lines interned to small ints (no string is ever built for a line: the
// split parts are the map keys, and a last line without a newline takes a
// negative id). Only the furthest x per diagonal is kept, in one flat
// triangular V array (x+1, 0 = unreachable), and the script is rebuilt by
// backtracking with the identical choice rule, so the answer is byte-identical.
export function run(input) {
  if (input === null || typeof input !== 'object' || typeof input.old !== 'string' || typeof input.new !== 'string') {
    throw new TypeError('makefun-diff: the input is { old, new }, two strings');
  }
  const mapNL = new Map();
  const mapBare = new Map();
  const op = input.old.split('\n');
  const np = input.new.split('\n');
  const oLast = op.length - 1, nLast = np.length - 1;
  const n = op[oLast] === '' ? oLast : op.length;
  const m = np[nLast] === '' ? nLast : np.length;
  const A = new Int32Array(n), B = new Int32Array(m);
  for (let i = 0; i < oLast; i++) {
    const s = op[i];
    let id = mapNL.get(s);
    if (id === undefined) { id = mapNL.size; mapNL.set(s, id); }
    A[i] = id;
  }
  if (n > oLast) {
    const s = op[oLast];
    let id = mapBare.get(s);
    if (id === undefined) { id = mapBare.size; mapBare.set(s, id); }
    A[oLast] = -1 - id;
  }
  for (let i = 0; i < nLast; i++) {
    const s = np[i];
    let id = mapNL.get(s);
    if (id === undefined) { id = mapNL.size; mapNL.set(s, id); }
    B[i] = id;
  }
  if (m > nLast) {
    const s = np[nLast];
    let id = mapBare.get(s);
    if (id === undefined) { id = mapBare.size; mapBare.set(s, id); }
    B[nLast] = -1 - id;
  }

  let p = 0;
  while (p < n && p < m && A[p] === B[p]) p++;
  let s = 0;
  while (s < n - p && s < m - p && A[n - 1 - s] === B[m - 1 - s]) s++;
  const N = n - p - s, M = m - p - s;

  let mid = null;
  if (N === 0 && M === 0) mid = [];
  else if (N === 0) mid = [[2, M]];
  else if (M === 0) mid = [[1, N]];
  else mid = myers(A, B, p, N, M);

  const runs = [];
  const push = (kind, count) => {
    if (count <= 0) return;
    const l = runs[runs.length - 1];
    if (l && l[0] === kind) l[1] += count; else runs.push([kind, count]);
  };
  push(0, p);
  for (let i = 0; i < mid.length; i++) push(mid[i][0], mid[i][1]);
  push(0, s);

  const changes = [];
  let o = 0, q = 0, deleted = 0, inserted = 0;
  for (let i = 0; i < runs.length; i++) {
    const kind = runs[i][0], count = runs[i][1];
    if (kind === 0) { o += count; q += count; continue; }
    let c = changes[changes.length - 1];
    if (!c || c.o + c.dels !== o || c.p + c.ins !== q) {
      c = { o, p: q, dels: 0, ins: 0 };
      changes.push(c);
    }
    if (kind === 1) { c.dels += count; o += count; deleted += count; }
    else { c.ins += count; q += count; inserted += count; }
  }
  const hunks = [];
  for (let i = 0; i < changes.length; i++) {
    const c = changes[i];
    const h = hunks[hunks.length - 1];
    const pv = h && h[h.length - 1];
    if (pv && c.o - (pv.o + pv.dels) <= 6) h.push(c);
    else hunks.push([c]);
  }
  const out = [`makefun-diff/1 old=${n} new=${m} hunks=${hunks.length} deleted=${deleted} inserted=${inserted}\n`];
  for (let hi = 0; hi < hunks.length; hi++) {
    const h = hunks[hi];
    const first = h[0], last = h[h.length - 1];
    const oldStart = Math.max(0, first.o - 3);
    const newStart = first.p - (first.o - oldStart);
    const after = Math.min(3, n - (last.o + last.dels));
    const oldEnd = last.o + last.dels + after;
    const newEnd = last.p + last.ins + after;
    out.push(`@ ${oldStart + 1} ${oldEnd - oldStart} ${newStart + 1} ${newEnd - newStart}\n`);
    let at = oldStart;
    for (let ci = 0; ci < h.length; ci++) {
      const c = h[ci];
      for (; at < c.o; at++) wr(out, '=', op, at, oLast);
      for (let i = 0; i < c.dels; i++) wr(out, '-', op, c.o + i, oLast);
      for (let i = 0; i < c.ins; i++) wr(out, '+', np, c.p + i, nLast);
      at = c.o + c.dels;
    }
    for (; at < oldEnd; at++) wr(out, '=', op, at, oLast);
  }
  return out.join('');
}

// One patch line as separate pieces (join() does the only concatenation).
// A line has a newline iff its index is before the text's last split part.
function wr(out, op, parts, i, last) {
  out.push(op, parts[i]);
  if (i < last) out.push('\n');
  else out.push('\n%\n');
}

// Myers greedy search on A[p..p+N), B[p..p+M). V is one flat Int32Array, row d
// at offset d*d, diagonal k = j-d at d*d + j, storing x+1 (0 = unreachable).
// One V array reused across cases (run() is sequential): avoids a 64 MB
// allocation and its zero-fill per case. Grows if a larger D needs it.
let Vcache = null;
function myers(A, B, p, N, M) {
  const a = A.subarray(p, p + N);
  const b = B.subarray(p, p + M);
  let V = Vcache || (Vcache = new Int32Array(1 << 24));
  let x = 0, y = 0;
  while (x < N && y < M && a[x] === b[y]) { x++; y++; }
  V[0] = x + 1;
  let D = -1;
  if (x >= N && y >= M) {
    D = 0;
  } else {
    outer: for (let d = 1; d <= N + M; d++) {
      if ((d + 1) * (d + 1) > V.length) {
        let nl = V.length;
        while ((d + 1) * (d + 1) > nl) nl *= 2;
        const nV = new Int32Array(nl);
        nV.set(V);
        V = Vcache = nV;
      }
      const base = d * d, pb = (d - 1) * (d - 1), dd = 2 * d;
      // j = 0 (k = -d): insertion only; its source is V[pb].
      let delRaw = V[pb];
      {
        const xp = delRaw - 1;
        if (xp >= 0 && xp + d - 1 < M) {
          x = xp; y = x + d;
          const lim = N < M - d ? N : M - d;
          while (x < lim && a[x] === b[y]) { x++; y++; }
          V[base] = x + 1;
          if (x >= N && y >= M) { D = d; break outer; }
        } else {
          V[base] = 0;
        }
      }
      // Interior diagonals; the insertion source of j is the deletion
      // source of j+2, so it is carried instead of re-read.
      for (let j = 2; j < dd; j += 2) {
        const insRaw = V[pb + j];
        const xd0 = delRaw - 1, xi0 = insRaw - 1;
        const k = j - d;
        const xd = xd0 < N ? xd0 : -1;
        const xi = xi0 - k - 1 < M ? xi0 : -1;
        delRaw = insRaw;
        if (xd < 0 && xi < 0) { V[base + j] = 0; continue; }
        if (xd >= 0 && (xi < 0 || xd + 1 >= xi)) x = xd + 1;
        else x = xi;
        y = x - k;
        const lim = N < M + k ? N : M + k;
        while (x < lim && a[x] === b[y]) { x++; y++; }
        V[base + j] = x + 1;
        if (x >= N && y >= M) { D = d; break outer; }
      }
      // j = 2d (k = d): deletion only; its source is the carried value.
      {
        const xp = delRaw - 1;
        if (xp >= 0 && xp < N) {
          x = xp + 1; y = x - d;
          const lim = N < M + d ? N : M + d;
          while (x < lim && a[x] === b[y]) { x++; y++; }
          V[base + dd] = x + 1;
          if (x >= N && y >= M) { D = d; break outer; }
        } else {
          V[base + dd] = 0;
        }
      }
    }
  }
  if (D < 0) throw new Error('makefun-diff: the search ended without reaching both ends');
  const rev = [];
  x = N; y = M;
  if (D === 0) {
    rev.push([0, V[0] - 1]);
  } else {
    for (let d = D; d >= 1; d--) {
      const k = x - y;
      const pb = (d - 1) * (d - 1);
      const j = k + d;
      const xd0 = j > 0 ? V[pb + j - 2] - 1 : -1;
      const xi0 = j < 2 * d ? V[pb + j] - 1 : -1;
      const xd = xd0 >= 0 && xd0 < N ? xd0 : -1;
      const xi = xi0 >= 0 && xi0 - k - 1 < M ? xi0 : -1;
      let kind, xPrev, yPrev, xAfter;
      if (xd >= 0 && (xi < 0 || xd + 1 >= xi)) {
        kind = 1; xPrev = xd; yPrev = xd - (k - 1); xAfter = xd + 1;
      } else {
        kind = 2; xPrev = xi; yPrev = xi - (k + 1); xAfter = xi;
      }
      const snake = x - xAfter;
      if (snake > 0) rev.push([0, snake]);
      rev.push([kind, 1]);
      x = xPrev; y = yPrev;
    }
    const s0 = V[0] - 1;
    if (s0 > 0) rev.push([0, s0]);
  }
  rev.reverse();
  const runs = [];
  for (let i = 0; i < rev.length; i++) {
    const kind = rev[i][0], count = rev[i][1];
    const l = runs[runs.length - 1];
    if (l && l[0] === kind) l[1] += count; else runs.push([kind, count]);
  }
  return runs;
}
