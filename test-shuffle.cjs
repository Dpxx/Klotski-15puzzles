// Independent reference distances by breadth-first search from the goal.
const assert = require('node:assert/strict')
const {isSolvable, hasShortSolution, drawBoard} = require('./shuffle.js')

for (const n of [3, 4]) {
  const goal = Array.from({length:n*n}, (_,i) => (i+1) % (n*n))
  const key = a => String.fromCharCode(...a)
  const seen = new Set([key(goal)])
  let layer = [goal]
  for (let depth = 0; depth <= n*n; depth++) {
    const next = []
    for (const a of layer) {
      const before = key(a)
      assert(isSolvable(a, n))
      assert.equal(hasShortSolution(a, n), depth < n*n)
      assert.equal(key(a), before)
      if (depth === n*n) continue
      const i = a.indexOf(0)
      for (const j of [i-n, i+n, i-1, i+1]) {
        if (j < 0 || j >= a.length || Math.abs(j%n - i%n) > 1) continue
        const b = a.slice()
        b[i] = a[j]
        b[j] = 0
        if (seen.has(key(b))) continue
        seen.add(key(b))
        next.push(b)
      }
    }
    if (depth === n*n) console.log(n, 'below threshold:', seen.size-layer.length, 'at threshold:', layer.length)
    else layer = next
  }
  for (const a of layer) seen.delete(key(a))
  let lightCount = 0
  for (let i = 0; i < 10000; i++) {
    const {tiles:a, light} = drawBoard(n)
    if (light) {
      assert.equal(n, 4)
      lightCount++
      // Exactly 23 moves puts the blank on the opposite checkerboard color.
      const z = a.indexOf(0)
      assert.equal((Math.floor(z/n) + z%n)%2, 1)
    } else {
      assert(!seen.has(key(a)))
    }
    assert.deepEqual(new Set(a), new Set(goal))
    // Independent solvability invariant: parity of the full permutation
    // (including the blank) equals the blank's checkerboard displacement.
    const blank = a.indexOf(0)
    let swaps = 0
    for (let j = 0; j < a.length; j++) {
      const k = a.indexOf(goal[j])
      if (k === j) continue
      ;[a[j], a[k]] = [a[k], a[j]]
      swaps++
    }
    assert.equal(swaps%2, (Math.floor(blank/n) + blank%n)%2)
  }
  assert(n === 3 ? lightCount === 0 : Math.abs(lightCount - 3000) < 400)
  console.log(n, 'passed 10000 shuffles, light:', lightCount)
}
