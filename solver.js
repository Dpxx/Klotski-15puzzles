// A* for 3×3, weighted A* with the original 15-move lookup for 4×4.
onmessage=async ({data})=>{
  let lookup={}
  if(data.length===16){
    try{
      const text=await (await fetch('record_15.json')).text()
      lookup=JSON.parse(text.slice(text.indexOf('{')))
    }catch{/* The search also works without the optional table. */}
  }
  postMessage(search(data,lookup))
}
function search(initial,lookup){
  const size=Math.sqrt(initial.length)
  const heap=[],best=new Map()
  function add(board,path){
    const key=board.join(' ')
    if(best.get(key)<=path.length)return
    best.set(key,path.length)
    let distance=0
    board.forEach((n,i)=>{
      if(n)distance+=Math.abs(i%size-(n-1)%size)+Math.abs(Math.floor(i/size)-Math.floor((n-1)/size))
    })
    const score=path.length+distance*(size===4?2:1)
    let i=heap.length
    while(i){
      const parent=(i-1)>>1
      if(heap[parent].score<=score)break
      heap[i]=heap[parent];i=parent
    }
    heap[i]={board,path,key,distance,score}
  }
  function pop(){
    const first=heap[0],last=heap.pop()
    if(heap.length){
      let i=0
      while(2*i+1<heap.length){
        let child=2*i+1
        if(heap[child+1]?.score<heap[child].score)child++
        if(heap[child].score>=last.score)break
        heap[i]=heap[child];i=child
      }
      heap[i]=last
    }
    return first
  }
  add(initial,[])
  while(heap.length&&best.size<300000){
    const {board,path,key,distance}=pop()
    if(!distance)return path
    if(path.length>best.get(key))continue
    if(lookup[key])return path.concat(lookup[key])
    const i=board.indexOf(0)
    for(const d of [-size,size,-1,1]){
      const j=i+d
      if(j<0||j>=board.length||Math.abs(i%size-j%size)>1)continue
      const next=board.slice()
      next[i]=next[j];next[j]=0
      add(next,path.concat(d))
    }
  }
  return null
}
