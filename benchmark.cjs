// node benchmark.cjs test_full.txt [--exact]
const fs = require('node:fs')
const assert = require('node:assert/strict')
const {join} = require('node:path')
const lines = fs.readFileSync(process.argv[2], 'utf8').trim().split(/\r?\n/)
const exact = process.argv.includes('--exact')
const numbers = line => line.trim().split(/\s+/).map(Number)
assert.equal(lines.length, 200)
globalThis.fetch = async () => new Response(fs.readFileSync(join(__dirname,'patterns.bin')))
let path
globalThis.self = {postMessage(moves) { path = moves }}
require('./solver.js')

async function benchmark() {
  const times = [], gaps = []
  for (let k=0; k<lines.length; k+=2) {
    const [id, optimal] = numbers(lines[k])
    // Rotate 180 degrees and relabel from blank-first to blank-last.
    const board = numbers(lines[k+1]).reverse().map(x=>x ? 16-x : 0)
    const start = performance.now()
    await self.onmessage({data:{board:board.slice(),exact}})
    times.push(performance.now()-start)
    for (const move of path) {
      const i = board.indexOf(0), j = i+move
      assert(j>=0 && j<16 && Math.abs(i%4-j%4)+Math.abs((i>>2)-(j>>2))===1)
      board[i] = board[j]
      board[j] = 0
    }
    assert.deepEqual(board,Array.from({length:16},(_,i)=>(i+1)%16))
    const gap = path.length-optimal
    assert(gap>=0 && (!exact || gap===0), 'Case '+id)
    gaps.push(gap)
  }
  times.sort((a,b)=>a-b)
  console.table({optimal:gaps.filter(x=>!x).length, meanExtra:gaps.reduce((a,b)=>a+b,0)/100,
    maxExtra:Math.max(...gaps), medianMs:(times[49]+times[50])/2, p95Ms:times[94]})
}
benchmark().catch(err=>{console.error(err);process.exitCode=1})
