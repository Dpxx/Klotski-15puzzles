'use strict'

// Each entry is the index of a legal destination for the blank.
function makeGrid(width) {
  const count = width * width
  const distance = (i, j) => Math.abs(i % width - j % width)
    + Math.abs(Math.floor(i / width) - Math.floor(j / width))
  const adjacent = Array.from({length: count}, (_, i) =>
    [i-width, i+width, i-1, i+1].filter(j => j >= 0 && j < count && distance(i,j) === 1))
  const cost = Array.from({length: count}, (_, tile) =>
    Uint8Array.from(adjacent, (_, i) => tile ? distance(tile-1, i) : 0))
  return {adjacent, cost}
}
const small = makeGrid(3), large = makeGrid(4)
// Pattern keys use five four-bit positions. The table stores half of
// (abstract distance - Manhattan distance), packed two entries per byte.
let patterns, loading
function prepare() {
  if (!loading) loading = (async () => {
    const response = await fetch('patterns.bin')
    if (!response.ok) throw Error('Pattern download failed')
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'))
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer())
    if (bytes.length !== (6<<19)) throw Error('Incomplete table')
    const expanded = new Uint8Array(6<<20)
    for (let i=0; i<bytes.length; i++) {
      expanded[2*i] = (bytes[i]&15)*2
      expanded[2*i+1] = bytes[i]>>3 & 30
    }
    patterns = expanded
  })().catch(() => { loading = null }) // Manhattan alone remains admissible.
  return loading
}
const transpose = i => (i%4)*4 + (i>>2)
const mirror = Array.from({length:16}, (_,i) => transpose(i))
const pos = new Uint8Array(16), reflected = new Uint8Array(16)
function locate(tile, i) {
  pos[tile] = i
  if (tile) reflected[mirror[tile-1]+1] = mirror[i]
}
function extra(p) {
  return patterns[p[1]|p[2]<<4|p[3]<<8|p[5]<<12|p[6]<<16]
    + patterns[1<<20|p[4]|p[7]<<4|p[8]<<8|p[11]<<12|p[12]<<16]
    + patterns[2<<20|p[9]|p[10]<<4|p[13]<<8|p[14]<<12|p[15]<<16]
}
function alternate(p) {
  return patterns[3<<20|p[1]|p[2]<<4|p[3]<<8|p[4]<<12|p[5]<<16]
    + patterns[4<<20|p[6]|p[7]<<4|p[8]<<8|p[10]<<12|p[11]<<16]
    + patterns[5<<20|p[9]|p[12]<<4|p[13]<<8|p[14]<<12|p[15]<<16]
}
function estimate(md) {
  return patterns ? md + Math.max(extra(pos),extra(reflected),alternate(pos),alternate(reflected)) : md
}

// IDA* with incremental Manhattan distance. At a fixed depth bound we
// prune only when even an admissible lower bound exceeds the moves left.
function direct(board, grid, budget = Infinity) {
  const {adjacent, cost} = grid
  const useTable = grid === large && patterns
  if (useTable) board.forEach(locate)
  const path = [], start = board.indexOf(0)
  const md = board.reduce((sum,tile,i) => sum + cost[tile][i], 0)
  function visit(i, previous, h, remaining) {
    if (!h) return true
    if (--budget < 0) return false
    for (const j of adjacent[i]) {
      if (j === previous) continue
      const tile = board[j]
      const next = h + cost[tile][i] - cost[tile][j]
      if (next >= remaining) continue
      if (useTable) {
        locate(tile,i)
        if (estimate(next) >= remaining) {
          locate(tile,j)
          continue
        }
      }
      board[i] = tile
      board[j] = 0
      path.push(j-i)
      const solved = visit(j, i, next, remaining-1)
      board[j] = tile
      board[i] = 0
      if (useTable) locate(tile,j)
      if (solved) return true
      path.pop()
      if (budget < 0) return false
    }
    return false
  }
  // Every move changes Manhattan distance by exactly one.
  for (let limit = useTable ? estimate(md) : md; budget >= 0; limit += 2) {
    if (visit(start, -1, md, limit)) return path
  }
  return null
}

// Bounded-memory weighted A*. Store two 32-bit words and a parent link
// per node. Hash collisions require an exact match of both words.
const capacity = 480000
let pool
function allocate() {
  const words = () => new Int32Array(capacity)
  return {lo:words(), hi:words(), parent:words(), next:words(),
    depth:new Uint16Array(capacity), blank:new Uint8Array(capacity),
    slots:new Int32Array(1<<20), heads:new Int32Array(4096)}
}
function weighted(board, weight, limit) {
  const {lo,hi,parent,next,depth,blank,slots,heads} = pool ??= allocate()
  const {adjacent,cost} = large
  slots.fill(0)
  heads.fill(0)
  let count=0, min=0
  function add(a,b,z,g,h,from) {
    let slot = (Math.imul(a,0x9e3779b1) ^ Math.imul(b,0x85ebca77))
    slot = (slot ^ slot>>>16) & (slots.length-1)
    while (slots[slot]) {
      const old = slots[slot]
      if (lo[old]===a && hi[old]===b) {
        if (depth[old]<=g) return
        break
      }
      slot = (slot+1)&(slots.length-1)
    }
    const id=++count
    slots[slot]=id
    lo[id]=a; hi[id]=b; blank[id]=z; parent[id]=from; depth[id]=g
    const score=Math.min(heads.length-1, 16*g+weight*h)
    next[id]=heads[score]
    heads[score]=id
    if (score<min) min=score
  }
  let low=0, high=0
  board.forEach((tile,i)=>{
    if (i<8) low |= tile<<(4*i)
    else high |= tile<<(4*(i-8))
  })
  add(low,high,board.indexOf(0),0,0,0)
  while (count<limit-4) {
    while (min<heads.length && !heads[min]) min++
    if (min===heads.length) break
    const id=heads[min], a=lo[id], b=hi[id], i=blank[id]
    heads[min]=next[id]
    if (a===(0x87654321|0) && b===0x0fedcba9) {
      const path=[]
      for (let k=id; parent[k]; k=parent[k]) path.push(blank[k]-blank[parent[k]])
      return path.reverse()
    }
    let md=0
    for (let k=0;k<16;k++) {
      const tile=((k<8?a:b) >>> ((k&7)*4)) & 15
      locate(tile,k)
      md+=cost[tile][k]
    }
    for (const j of adjacent[i]) {
      if (parent[id] && j===blank[parent[id]]) continue
      const tile=((j<8?a:b) >>> ((j&7)*4)) & 15
      const put=tile<<((i&7)*4), remove=tile<<((j&7)*4)
      locate(tile,i)
      const h=estimate(md+cost[tile][i]-cost[tile][j])
      locate(tile,j)
      add(a^(i<8?put:0)^(j<8?remove:0), b^(i>=8?put:0)^(j>=8?remove:0),
        j,depth[id]+1,h,id)
    }
  }
  return null
}

// Input permutation and parity are validated in game.js before dispatch.
async function solve(board, exact) {
  if (board.length===9) return direct(board,small)
  const quick=direct(board,large,1500)
  if (quick) return quick
  await prepare()
  if (exact) return direct(board,large)
  const optimal = direct(board,large,30000)
  if (optimal) return optimal
  // Integer priorities represent g + (weight/16)*h. Restart with a
  // stronger goal bias only when the previous frontier outgrows the pool.
  for (const weight of [17,18,20,24,32]) {
    const path = weighted(board,weight,capacity)
    if (path) return path
  }
  return direct(board,large)
}
self.onmessage=async ({data})=>{
  if (data==='prepare') { prepare(); return }
  self.postMessage(await solve(data.board || data,data.exact))
}
