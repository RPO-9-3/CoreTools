import {$,money,api} from './common.js'
export function getRating(catalog,p){
  const c=catalog.cpu[p.cpu].score,g=catalog.gpu[p.gpu].score,m=catalog.ram[p.ram].gb
  return [Math.round((c*.3+g*.7)*(m<16?.75:1)),c,g,Math.min(m/32*100,100)]
}
export function setupComparison({catalog,keys,labels,ids,presets,sum,checkParts,driveName,show,identify}){
  const rating=p=>getRating(catalog,p)
  const modal=$('dialog')
  $('#close').onclick=()=>modal.close()
  $('#perf').onclick=()=>{
    if(!catalog)return
    const values=rating(ids())
    $('#modal').innerHTML='<h2>Производительность</h2><p>Условная оценка из 100 баллов</p>'+
      ['Игровой индекс','Процессор','Видеокарта','Объём памяти'].map((title,i)=>
      '<div class="meter">'+title+'<b>'+values[i]+'</b><progress max="100" value="'+values[i]+'"></progress></div>').join('')+
      '<small>Индекс складывается из 70% оценки видеокарты и 30% оценки процессора. При памяти меньше 16 ГБ снимается 25%. За 100 приняты RTX 5080, Ryzen 7 7800X3D и 32 ГБ памяти. Баллы моделей назначены вручную для учебного сравнения. Они не показывают реальные FPS.</small>'
    modal.showModal()
  }
  $('#compare').onclick=async()=>{
    if(!catalog)return
    show(false)
    $('#editor').hidden=true
    $('#main').className=''
    $('#duel').hidden=false
    $('#compare').className='active'
    const box=$('#versus')
    box.textContent='Загрузка…'
    try{
      const options=[{name:'Текущая',parts:ids()},...presets,...(await identify()?await api('builds'):[])]
      box.innerHTML='<div class="pair"><b>Параметр</b><select aria-label="Первая сборка"></select><select aria-label="Вторая сборка"></select></div><div id="rows"></div>'
      const menus=[...box.querySelectorAll('select')]
      menus.forEach((s,i)=>{
        options.forEach((o,j)=>s.add(new Option((j>presets.length?'Моя · ':'')+o.name,j)))
        s.value=i?presets.length:0
        s.onchange=draw
      })
      let token=0
      async function draw(){
        const n=++token
        const [a,b]=menus.map(s=>options[+s.value].parts)
        const rows=box.querySelector('#rows')
        rows.replaceChildren()
        function line(title,x,y){
          const row=document.createElement('div')
          row.className='pair'+(x===y?' same':'')
          for(const v of [title,x,y]){
            const cell=document.createElement('span')
            cell.textContent=v
            row.append(cell)
          }
          rows.append(row)
        }
        const d=sum(b)-sum(a)
        line('Стоимость',money(sum(a)),money(sum(b)))
        line('Разница','Базовая цена',d===0?'Без разницы':(d>0?'+ ':'− ')+money(Math.abs(d)))
        line('Игровой индекс',rating(a)[0]+' / 100',rating(b)[0]+' / 100')
        for(const k of keys){
          if(k==='drive2'&&a[k]==null&&b[k]==null)continue
          const detail=i=>{if(i==null)return ['cooler','case'].includes(k)?catalog[k][0].name:'Нет';const p=catalog[k][i];return [catalog[k]===catalog.ssd?driveName(p):p.name,p.format,p.length&&p.length+' мм',p.height&&p.height+' мм',p.radiator&&p.radiator+' мм',p.capacity&&'до '+p.capacity+' Вт',p.ram,p.power&&p.power+' Вт',money(p.price)].filter(Boolean).join(' · ')}
          line(labels[k]||"Второй накопитель",detail(a[k]),detail(b[k]))
        }
        try{
          const results=await Promise.all([a,b].map(checkParts))
          if(n!==token)return
          line('Потребление',...results.map(r=>r.load+' Вт'))
          line('Рекомендуемый БП',...results.map(r=>r.minimum+' Вт'))
          line('Место для видеокарты',...results.map(r=>r.fit?'До '+r.fit.gpuLimit+' мм':'Неизвестно'))
          if(results.some(r=>r.fit?.mount))
            line('Крепление СЖО',...results.map(r=>r.fit?.mount||'—'))
          const builds=[a,b]
          line('Совместимость',...results.map((r,i)=>{
            if(r.errors.length)return r.errors.join('. ')
            if(!r.fit)return 'Проверьте свой корпус'
            return builds[i].cooler?'Совместимо':'Проверьте своё охлаждение'
          }))
        }catch(e){if(n===token)line('Проверка',e.message,e.message)}
      }
      draw()
    }catch(e){box.textContent=e.message}
  }
  
}

export function assess({catalog,parts,result,allowed,presets,sum,apply}){
  const tips=$('#tips')
  if(result.errors.length||!parts.case||!parts.cooler){
    $('#basis').textContent=result.errors.length?'Сначала устраните несовместимость.':'Для оценки выберите корпус и охлаждение с известной ценой.'
    return
  }
  const index=p=>getRating(catalog,p)[0]
  const best=Math.max(...presets.map(({parts:p})=>index(p)/sum(p)))
  const score=Math.min(10,10*index(parts)/result.total/best)
  $('#score').textContent=score.toFixed(1).replace('.',',')+' / 10'
  $('#basis').textContent=money(Math.round(result.total/index(parts)))+' за балл игрового индекса'
  if(!allowed){tips.textContent='Не удалось проверить замены.';return}
  const rules={
    cpu:(a,b)=>b.score>=a.score,
    gpu:(a,b)=>b.score>=a.score,
    ram:(a,b)=>b.gb>=a.gb,
    board:(a,b)=>b.m2>=a.m2,
    cooler:(_,b)=>b.capacity>0,
    case:(_,b)=>!!b.formats,
    psu:(a,b)=>b.power>=a.power
  }
  const reasons={cpu:'Индекс процессора не ниже',gpu:'Игровой индекс не ниже',ram:'Объём памяти не меньше',board:'Не меньше слотов M.2, проверьте порты',cooler:'Хватает теплоотвода по расчёту',case:'Детали помещаются по каталогу',psu:'Мощность не ниже, проверьте разъёмы'}
  const choices=[]
  for(const [k,accept] of Object.entries(rules)){
    const a=catalog[k][parts[k]]
    const i=allowed[k].filter(i=>accept(a,catalog[k][i])).sort((i,j)=>catalog[k][i].price-catalog[k][j].price)[0]
    const b=catalog[k][i]
    if(b&&a.price>b.price)choices.push({k,i,b,saved:a.price-b.price})
  }
  if(!choices.length)tips.textContent='Более дешёвых замен по выбранным критериям не найдено.'
  else tips.textContent='Можно сэкономить'
  for(const {k,i,b,saved} of choices.sort((a,b)=>b.saved-a.saved).slice(0,2)){
    const btn=document.createElement('button'),title=document.createElement('strong')
    title.textContent='Заменить · −'+money(saved)
    btn.append(title,b.name+' · '+reasons[k])
    btn.onclick=()=>apply(k,i)
    tips.append(btn)
  }
}
