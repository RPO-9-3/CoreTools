import {$,money,api} from './common.js'
export function setupComparison({catalog,keys,labels,ids,presets,sum,checkParts,driveName,show,identify}){
  function rating(p){
    const c=catalog.cpu[p.cpu].score,g=catalog.gpu[p.gpu].score,m=catalog.ram[p.ram].gb
    return [Math.round((c*.3+g*.7)*(m<16?.75:1)),c,g,Math.min(m/32*100,100)]
  }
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
        options.forEach((o,j)=>s.add(new Option((j>3?'Моя · ':'')+o.name,j)))
        s.value=i?3:0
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
