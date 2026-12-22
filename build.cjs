// Run with Node.js in the project directory to rebuild the optional 4x4 tables.
const fs = require('node:fs')
const {gzipSync} = require('node:zlib')
const groups = [[1,2,3,5,6],[4,7,8,11,12],[9,10,13,14,15],
  [1,2,3,4,5],[6,7,8,10,11],[9,12,13,14,15]]
const adjacent = Array.from({length:16}, (_, i) =>
  [i-4,i+4,i-1,i+1].filter(j=>j>=0 && j<16 && Math.abs(i%4-j%4)<2))
const packed = Buffer.alloc(6 << 19)
function generate(tiles, index) {
  // Six nibbles: five locations plus the blank. Only a tracked move costs 1.
  const visited = new Uint8Array(1<<24)
  const dist = new Uint8Array(1<<20).fill(255)
  let current = new Uint32Array(5765760), next = new Uint32Array(current.length)
  const goal = tiles.reduce((key,t,k)=>key | ((t-1) << (4*k)),0)
  current[0] = (goal<<4)|15
  visited[current[0]] = 1
  let count = 1
  for (let cost=0; count; cost++) {
    let tail=0
    for (let head=0; head<count; head++) {
      const s=current[head], blank=s&15, key=s>>>4
      if (visited[s] !== cost+1) continue
      if (dist[key]===255) dist[key]=cost
      for (const j of adjacent[blank]) {
        let child=(s&~15)|j, moved=false
        for (let shift=4; shift<=20; shift+=4) {
          if (((s>>>shift)&15)===j) {
            child^=(blank^j)<<shift
            moved=true
            break
          }
        }
        // A cheaper zero-cost route can supersede a queued unit-cost route.
        if (visited[child] && visited[child]<=cost+1+Number(moved)) continue
        visited[child]=cost+1+Number(moved)
        if (moved) next[tail++]=child
        else current[count++]=child
      }
    }
    ;[current,next]=[next,current]
    count=tail
  }
  let seen=0
  for (let key=0; key<dist.length; key++) {
    if (dist[key]===255) continue
    seen++
    let delta=dist[key]
    for (let k=0;k<5;k++) {
      const a=(key>>>(4*k))&15,b=tiles[k]-1
      delta-=Math.abs(a%4-b%4)+Math.abs((a>>2)-(b>>2))
    }
    if (delta<0 || delta>30 || delta%2) throw Error('Bad distance')
    packed[(index<<19)+(key>>1)] |= (delta/2) << ((key&1)*4)
  }
  if (seen!==524160) throw Error('Missing patterns')
}
groups.forEach(generate)
fs.writeFileSync('patterns.bin',gzipSync(packed,{level:9}))
