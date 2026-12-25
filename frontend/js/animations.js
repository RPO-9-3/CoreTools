import {$,setText} from './common.js'
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
const counters=new WeakMap()
const presetButtons=[...document.querySelectorAll('#presets button')]
function setPowerLevel(total,preset){
  const card=$('.top')
  const level=['start','balance','gaming','max'][preset]??(total<100000?'start':total<170000?'balance':total<230000?'gaming':'max')
  if(card.dataset.level!==level)card.dataset.level=level
}
function stopCounter(el){
  const state=counters.get(el)
  if(state?.frame!=null){
    cancelAnimationFrame(state.frame)
    state.frame=null
  }
}
function countTo(el,target,format,duration=300){
  const previous=counters.get(el)
  stopCounter(el)
  if(previous?.value===target)return
  const start=previous?.value??target
  const state={value:start}
  counters.set(el,state)
  const begin=performance.now()
  function draw(now){
    const t=reducedMotion.matches||start===target?1:Math.max(0,Math.min(1,(now-begin)/duration))
    if(counters.get(el)!==state)return
    const value=Math.round(target+(start-target)*(1-t)**3)
    if(value!==state.value||!previous){
      state.value=value
      setText(el,format(value))
    }
    state.frame=t<1&&value!==target?requestAnimationFrame(draw):null
  }
  draw(begin)
}
function updatePower(load,power){
  const bar=$('#powerBar')
  const ratio=load/power
  const label=load+' из '+power+' Вт · '+Math.round(ratio*100)+'%'
  if(bar.title===label)return
  bar.style.setProperty('--usage',Math.min(1,ratio))
  bar.setAttribute('aria-valuenow',Math.min(100,ratio*100).toFixed(1))
  bar.setAttribute('aria-valuetext',label)
  bar.title=label
}
export {stopCounter,countTo,updatePower,setPowerLevel,presetButtons,counters}
