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
