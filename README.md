# makefun-diff-speed

[![make.fun · diff-speed-01-run-20261126](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/naki0227/makefun-diff-speed/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/naki0227/makefun-diff-speed/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)

A faster drop-in for makefun-diff 1.0.0 (make.fun's own line diff), written for
the [diff-speed-01-run-20261126](https://make.fun/bounty/diff-speed-01-run-20261126) bounty. It returns byte-identical patches and
runs several times faster than the house baseline.

## How it works

- Lines are interned to small integers (the split parts are the map keys, so no
  line string is ever built; a last line without a newline takes a negative
  id), which makes every line comparison in the search a single integer
  comparison.
- Myers's greedy search with make.fun's exact tie-break (a deletion wins when
  it reaches at least as far as an insertion), keeping only the furthest `x`
  per diagonal in one flat triangular `V` array (`x+1`, `0` = unreachable).
  The array is reused across the set's cases to avoid a 64 MB allocation per
  case, and every row entry is written (or explicitly zeroed) so reuse never
  leaks a stale diagonal.
- The edit script is rebuilt by backtracking with the identical choice rule,
  then formatted exactly like the reference (same hunks, context, and `%`
  markers for lines without a trailing newline).

## Layout

- `main.ts` — the house baseline's driver (unchanged): reads
  `/input/cases.json`, answers each case with `run()` from `solve.js`, writes
  `/output/answers.json`.
- `solve.js` — the implementation; `run(input)` returns makefun-diff's patch
  of `{ old, new }` as one string.

## Local verification

Practice set (kit `practice/`): 4/4 answers byte-identical to
`practice/reference/expected.json`. `run()` over the 4 practice cases takes
~0.3 s on this machine, versus ~1.5 s wall for the house baseline's program.

License: MIT.
