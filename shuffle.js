'use strict'

// The goal has zero inversions and the blank in the bottom row.
function isSolvable(a, n) {
  let parity = n % 2 ? 0 : n - 1 - Math.floor(a.indexOf(0) / n)
  for (let i = 0; i < a.length; i++) {
    for (let j = i + 1; j < a.length; j++) {
      if (a[j] && a[i] > a[j]) parity ^= 1
    }
  }
  return (parity & 1) === 0
}

// Decide whether a solution shorter than n² exists. Most random boards
// are ruled out by the initial Manhattan lower bound without any search.
function hasShortSolution(a, n) {
  const distance = (i, j) => Math.abs(i % n - j % n) +
    Math.abs(Math.floor(i / n) - Math.floor(j / n))
  const initial = a.reduce((sum, tile, i) =>
    tile ? sum + distance(i, tile - 1) : sum, 0)

  function visit(blank, previous, h, left) {
    if (h > left) return false
    if (!h) return true
    for (const j of [blank - 1, blank + 1, blank - n, blank + n]) {
      if (j === previous || j < 0 || j >= a.length || distance(blank, j) !== 1) continue
      const tile = a[j]
      const next = h + distance(blank, tile - 1) - distance(j, tile - 1)
      a[blank] = tile
      a[j] = 0
      const found = visit(j, blank, next, left - 1)
      a[j] = tile
      a[blank] = 0
      if (found) return true
    }
    return false
  }
  return visit(a.indexOf(0), -1, initial, n * n - 1)
}

const bytes = new Uint8Array(32)
let cursor = bytes.length
function below(bound) {
  const limit = 256 - 256 % bound
  for (;;) {
    if (cursor === bytes.length) {
      crypto.getRandomValues(bytes)
      cursor = 0
    }
    const value = bytes[cursor++]
    if (value < limit) return value % bound
  }
}

function randomBoard(n) {
  for (;;) {
    const a = Array.from({length: n * n}, (_, i) => i)
    for (let i = a.length - 1; i > 0; i--) {
      const j = below(i + 1)
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    // Swapping labels 1 and 2 pairs each unsolvable permutation with
    // exactly one solvable permutation, preserving the uniform distribution.
    if (!isSolvable(a, n)) {
      const i = a.indexOf(1), j = a.indexOf(2)
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    if (!hasShortSolution(a, n)) return a
  }
}

// Keep the original 23-move walk for the light 4x4 draws.
function shortWalk() {
  const a = Array.from({length:16}, (_, i) => (i+1)%16)
  let blank = 15, previous = -1
  for (let k = 0; k < 23; k++) {
    const choices = [blank-4, blank+4, blank-1, blank+1].filter(j =>
      j >= 0 && j < 16 && j !== previous && Math.abs(blank%4 - j%4) <= 1)
    const j = choices[below(choices.length)]
    a[blank] = a[j]
    a[j] = 0
    previous = blank
    blank = j
  }
  return a
}

function drawBoard(n) {
  const light = n === 4 && below(10) < 3
  return {light, tiles: light ? shortWalk() : randomBoard(n)}
}

if (typeof module !== 'undefined') module.exports = {isSolvable, hasShortSolution, randomBoard, drawBoard}
