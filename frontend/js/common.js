const $=s=>document.querySelector(s)
const rubles=new Intl.NumberFormat('ru-RU')
const money=n=>rubles.format(n)+' ₽'
function setText(el,text){
  if(el.textContent!==text)el.textContent=text
}
async function api(path,data,method=data?"POST":"GET"){
  const res=await fetch('/api/'+path,data?{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{method})
  const obj=await res.json()
  if(!res.ok) throw Error(obj.error)
  return obj
}

export {$,money,setText,api}

export function sharing({catalog,keys,labels,ids,sum,open}){
  const note=$('#shareNote'),field=$('#copyLink')
  function link(idsCache){
    return location.origin+location.pathname+'#pc='+keys.map(k=>idsCache[k]??'').join('.')
  }

  function read(){
    if(!location.hash.startsWith('#pc='))return
    const values=location.hash.slice(4).split('.')
    const parts={}
    if(values.length!==keys.length||keys.some((k,i)=>{
      const v=values[i]
      if(k==='drive2'&&v==='')return false
      if(!/^\d{1,4}$/.test(v)||!catalog[k][Number(v)])return true
      parts[k]=Number(v)
      return false
    })){
      note.textContent='Некорректная ссылка. Выбор оставлен без изменений.'
      return
    }
    open(parts)
  }
  window.addEventListener('hashchange',read)
  $('#share').disabled=$('#export').disabled=false
  $('#share').onclick=async()=>{
    const idsCache=ids()
    const url=link(idsCache)
    const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
    const hint=local?' Адрес локальный. Для друга скачайте TXT.':''
    try{
      await navigator.clipboard.writeText(url)
      note.textContent='Ссылка скопирована.'+hint
      field.hidden=true
    }catch{
      field.value=url
      field.hidden=false
      field.select()
      note.textContent='Скопируйте выделенную ссылку.'+hint
    }
  }
  $('#export').onclick=()=>{
    const idsCache=ids()
    const lines=Object.entries(idsCache).map(([k,i])=>{
      const item=catalog[k][i]
      return (labels[k]||'Второй накопитель')+' — '+item.name+' · '+money(item.price)
    })
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob(['\uFEFFCoreTools\n\n'+lines.join('\n')+'\n\nИтого по каталогу: '+money(sum(idsCache))+'\n'+$('#status').textContent+'\n'+link(idsCache)],{type:'text/plain;charset=utf-8'}))
    a.download='CoreTools.txt'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }
  read()
}

