const $=s=>document.querySelector(s)
const board=$('#board'),input=$('#numbers'),out=$('output')
let size,start,cells,path,timer,worker
function stop(){
  clearInterval(timer)
  if ($('#solve').disabled) {
    worker?.terminate()
    worker=null
  }
  $('#cancel').hidden=true
  $('#solve').hidden=false
  $('#solve').disabled=false
}
function getWorker(){
  if(!worker){
    worker=new Worker('solver.js?v=2')
    worker.onerror=()=>{
      stop()
      worker=null
      out.textContent='求解器加载失败，请刷新页面后重试。'
    }
  }
  return worker
}
$('#cancel').onclick=()=>{stop();out.textContent='已取消求解。'}
function render(){
  cells.forEach((n,i)=>{
    if(!n)return
    let tile=board.querySelector('[data-number="'+n+'"]')
    if(!tile){
      tile=document.createElement('button')
      tile.textContent=tile.dataset.number=n
      const row=Math.floor((n-1)/size), col=(n-1)%size
      tile.dataset.layer=Math.min(row,col)
      tile.classList.toggle('column',row>col)
      tile.onclick=()=>{
        const j=cells.indexOf(n)
        if(!neighbors(cells.indexOf(0)).includes(j))return
        move(j);load(cells)
      }
      board.append(tile)
    }
    tile.style.width=tile.style.height=100/(size*1.1+.1)+'%'
    tile.style.transform='translate('+(10+i%size*110)+'%,'+(10+Math.floor(i/size)*110)+'%)'
  })
}
function neighbors(i){
  return [i-size,i+size,i-1,i+1].filter(j=>j>=0&&j<size*size&&Math.abs(i%size-j%size)<=1)
}
function move(j){
  const i=cells.indexOf(0)
  ;[cells[i],cells[j]]=[cells[j],cells[i]]
}
function load(a){
  stop();start=a.slice();cells=a.slice();input.value=a.join(' ')
  $('#replay').disabled=true;out.textContent='';render()
}
function shuffle(){
  const {tiles, light} = drawBoard(size)
  load(tiles)
  out.textContent = light ? '轻松打乱 · 从还原状态随机移动了 23 步。'
    : '随机打乱 · 最短解至少 '+(size*size)+' 步。'
}
document.querySelectorAll('[data-n]').forEach(btn=>btn.onclick=()=>{
  size=Number(btn.dataset.n)
  document.querySelectorAll('[data-n]').forEach(b=>b.setAttribute('aria-pressed',b===btn))
  board.replaceChildren();shuffle()
  $('#mode').hidden=size!==4
  if(size===4 && location.protocol!=='file:') getWorker().postMessage('prepare')
})
$('#shuffle').onclick=shuffle
$('#reset').onclick=()=>load(start)
input.oninput=()=>{stop();$('#replay').disabled=true;out.textContent=''}
function play(){
  stop();cells=start.slice();render()
  let step=0
  out.textContent='共 '+path.length+' 步'
  $('#replay').disabled=false
  timer=setInterval(()=>{
    move(cells.indexOf(0)+path[step++]);render()
    out.textContent='第 '+step+' / '+path.length+' 步'
    if(step===path.length){stop();out.textContent+=' · 已还原'}
  },410)
}
$('#replay').onclick=play
$('form').onsubmit=e=>{
  e.preventDefault()
  const a=input.value.trim().split(/[，,\s]+/).map(Number)
  const n=size*size
  if(a.length!==n||new Set(a).size!==n||a.some(x=>!Number.isInteger(x)||x<0||x>=n)){
    out.textContent='请将 0 到 '+(n-1)+' 各输入一次。';return
  }
  load(a)
  if(!isSolvable(a,size)){out.textContent='这个棋局无解，请检查数字顺序。';return}
  out.textContent='正在搜索…';$('#solve').disabled=true
  $('#cancel').hidden=false
  $('#solve').hidden=true
  if(location.protocol==='file:'){
    stop()
    out.textContent='请通过 HTTP 打开页面以使用求解器。'
    return
  }
  getWorker()
  worker.onmessage=({data})=>{
    $('#solve').disabled=false
    stop();path=data
    if(!path)out.textContent='已达搜索上限，请尝试更简单的棋局。'
    else if(!path.length)out.textContent='已还原。'
    else play()
  }
  worker.postMessage({board:a,exact:size===4 && $('#exact').checked})
}
$('[data-n]').click()
