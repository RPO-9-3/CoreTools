import {$,money,setText,api,sharing} from './common.js'
import {partIcon} from './icons.js'
import {stopCounter,countTo,updatePower,setPowerLevel,presetButtons,counters} from './animations.js'
import {setupAccount} from './auth.js'
import {setupBuilds} from './builds.js'
import {setupComparison,assess} from './comparison.js'
import {openStores} from './stores.js'
const labels={cpu:'Процессор',cooler:'Охлаждение ЦП',board:'Материнская плата',ram:'Оперативная память',gpu:'Видеокарта',ssd:'Накопитель',psu:'Блок питания',case:'Корпус'}
let catalog, revision=0
const ids=()=>Object.fromEntries(keys.filter(k=>k!=='drive2'||!$('#drive2').closest('.row').hidden).map(k=>[k,+$('#'+k).value]))
function toggleDrive(enabled){
  $('#drive2').closest('.row').hidden=!enabled
  $('#quantity').textContent=enabled?'2':'1'
  $('#extra').disabled=enabled
  $('#minus').disabled=!enabled
}
function restore(parts){
  toggleDrive(parts.drive2!=null)
  for(const k of keys){
    const field=$('#'+k), value=String(parts[k]??0)
    if(field.value!==value)field.value=value
  }
}
function driveName(p){return (p.type||'SSD')+' · '+p.name}
const checks=new Map()
function checkParts(parts){
  const key=keys.map(k=>parts[k]).join(',')
  if(!checks.has(key)){
    if(checks.size>=30)checks.delete(checks.keys().next().value)
    const request=api('check',{parts}).catch(err=>{checks.delete(key);throw err})
    checks.set(key,request)
    setTimeout(()=>{if(checks.get(key)===request)checks.delete(key)},15000)
  }
  return checks.get(key)
}
async function refresh(){
  const rev=++revision, parts=ids()
  stopCounter($('#total'))
  stopCounter($('#load'))
  const preset=presets.findIndex(p=>keys.every(k=>parts[k]===p.parts[k]))
  presetButtons.forEach((btn,i)=>{
    const pressed=String(i===preset)
    if(btn.getAttribute('aria-pressed')!==pressed)btn.setAttribute('aria-pressed',pressed)
  })
  $('form button').disabled=true
  setText($('#msg'),'')
  const board=catalog.board[parts.board]
  const used=[parts.ssd,parts.drive2].filter(i=>catalog.ssd[i]?.bus==='M.2').length
  setText($('#slots'),board.m2?'M.2: '+used+' / '+board.m2:'На плате нет слотов M.2')

  $('#slots').classList.toggle('overLimit',used>board.m2)
  for(const k in parts) updateRow(k,parts[k])
  setText($('#caseInfo'),'')
  for(const id of ['#shareNote','#basis','#tips'])setText($(id),'')
  $('#copyLink').hidden=true
  setText($('#score'),'—')
  options=api('options',{parts}).catch(()=>null)
  filterChoices(parts,rev)
  const status=$('#status')
  try{
    const r=await checkParts(parts)
    if(rev!==revision)return
    const box=catalog.case[parts.case]
    const fit=r.fit
    const details=fit?[
      box.formats.join(' / '),
      'Видеокарта до '+fit.gpuLimit+' мм',
      'Кулер до '+box.maxHeight+' мм',
      fit.mount?'СЖО '+fit.mount:box.front.length?'СЖО '+box.front.join(' / ')+' мм':'Без СЖО 240 / 360 мм'
    ].join(' · '):'Размеры своего корпуса проверьте вручную'
    setText($('#caseInfo'),details)
    setPowerLevel(r.total,preset)
    countTo($('#total'),r.total,money,350)

    countTo($('#load'),r.load,n=>n+' Вт')
    updatePower(r.load,catalog.psu[parts.psu].power)
    setText($('#minimum'),r.minimum+' Вт')
    status.classList.toggle('bad',!!r.errors.length)
    setText(status,r.errors.join('\n')||(!fit?'Проверьте размеры своего корпуса':!parts.cooler?'Проверьте размеры своего охлаждения':'✓  Компоненты совместимы'))
    $('form button').disabled=!!r.errors.length
    const allowed=await options
    if(rev===revision)assess({catalog,parts,result:r,allowed,presets,sum,apply(k,i){
      $('#'+k).value=i
      refresh()
    }})
  }catch(e){
    if(rev!==revision)return
    for(const el of [$('#total'),$('#load'),$('#minimum')]){
      stopCounter(el)
      counters.delete(el)
      el.textContent='—'
    }
    updatePower(0,1)
    $('#powerBar').setAttribute('aria-valuetext','Нет данных')
    $('#powerBar').title='Нет данных'
    $('#status').className='bad'
    $('#status').textContent=e.message
  }
}
async function init(){
  catalog=await api('catalog')
  catalog.drive2=catalog.ssd
  filter.disabled=false
  for(const key of keys){
    const title=key==='drive2'?'Второй накопитель':labels[key]
    const row=document.createElement('div')
    row.className='row'
    row.innerHTML='<span class="icon">'+partIcon(key==='drive2'?'ssd':key)+'</span><label>'+title+'<select id="'+key+'"></select></label><b id="price-'+key+'"></b>'
    const source=document.createElement('button')
    source.className='shops'
    source.title='Где купить'
    source.innerHTML='<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h3l2.4 12a2 2 0 0 0 2 1.6H19M6 6h16l-2.2 7H7"/><circle cx="10" cy="20" r="1.2"/><circle cx="18" cy="20" r="1.2"/></svg>'
    source.setAttribute('aria-haspopup','dialog')
    source.onclick=()=>openStores(catalog[key][$('#'+key).value])
    row.append(source)
    $('#parts').append(row)
    if(key==='cooler'||key==='case'){
      const note=document.createElement('small')
      note.id=key==='case'?'caseInfo':'coolingInfo'
      row.querySelector('label').append(note)
    }
    if(key==='drive2'){
      const bar=document.createElement('div')
      bar.className='driveBar'
      bar.innerHTML='<div class="step"><button id="extra" aria-label="Добавить диск">+</button><output id="quantity" aria-live="polite"></output><button id="minus" aria-label="Убрать второй диск">−</button></div><span id="slots"></span>'
      $('#parts').append(bar)
      toggleDrive(false)
      $('#minus').onclick=$('#extra').onclick=()=>{
        if(row.hidden){
          const primary=$('#ssd').value
          const board=catalog.board[$('#board').value]
          $('#drive2').value=$('#compatible').checked&&board.m2===1&&catalog.ssd[primary].bus==='M.2'?0:primary
        }
        toggleDrive(row.hidden)
        refresh()
        if(!row.hidden)$('#drive2').focus();else $('#extra').focus()
      }
    }
    catalog[key].forEach((p,i)=>{
      const spec=key==='cooler'?(p.height?[p.height+' мм']:[]):[p.format,p.length&&p.length+' мм',p.socket,p.ram,(p.power||p.w)?(p.power||p.w)+' Вт':''].filter(Boolean)
      const prefix=key==='cooler'&&p.capacity?(p.radiator?'СЖО '+p.radiator+' мм':'Кулер')+' · ':key==='board'?(p.m2?p.m2+'× M.2':'Без M.2')+' · ':''
      const option=new Option(prefix+[catalog[key]===catalog.ssd?driveName(p):p.name,...spec].join(' · '),i)
      $('#'+key).add(option)
    })
  }
  
  restore(presets[1].parts)
  $('#parts').onchange=refresh
  refresh()
  sharing({catalog,keys,labels,ids,sum,open(parts){
    resetEditing()
    show(false)
    restore(parts)
    refresh()
  }})
}
function show(list){
  $('#duel').hidden=true; $('#compare').className=''; $('#editor').hidden=list
  $('#saved').hidden=!list
  $('#main').className=list?'':'active'
  $('#list').className=list?'active':''
}
$('#main').onclick=()=>show(false)
const keys=Object.keys(labels).flatMap(k=>k==='ssd'?[k,'drive2']:[k])
const presets=[[4,1,7,0,7,0,0,1],[0,2,0,0,0,0,0,2],[1,2,1,2,4,1,1,3],[3,4,5,4,2,2,3,4]].map((values,i)=>({
 name:['Старт','Баланс','Гейминг','Максимум'][i],parts:Object.fromEntries(Object.keys(labels).map((k,j)=>[k,values[j]]))}))
function updateRow(k,i){
  const item=catalog[k][i], price=$('#price-'+k)
  if(price.dataset.index===String(i))return
  const previous=price.dataset.index
  price.dataset.index=i
  price.textContent=(item.estimated?'≈ ':'')+money(item.price)
  if(k==='case')price.nextElementSibling.hidden=!item.formats
  if(k==='cooler'){
    const row=price.closest('.row')
    row.querySelector('.icon').innerHTML=partIcon(item.radiator?'liquid':'cooler')
    price.nextElementSibling.hidden=!item.capacity
    setText($('#coolingInfo'),item.capacity
      ? 'Отвод тепла до '+item.capacity+' Вт · Потребление ≈ '+item.w+' Вт'
      : 'Проверьте крепление и теплоотвод своего кулера')
  }

  price.nextElementSibling.setAttribute('aria-label','Где купить '+item.name)
  const select=$('#'+k)
  const changed=previous===undefined?select.options:[select.options[previous],select.options[i]]
  for(const opt of changed){
    const part=catalog[k][+opt.value]
    if(!opt.dataset.title)opt.dataset.title=opt.text.split(' — ')[0]
    setText(opt,opt.dataset.title+(opt.selected?'':' — '+(part.estimated?'≈ ':'')+money(part.price)))
  }
}
function setTheme(value){
  document.documentElement.dataset.theme=value
  $('#theme').textContent=value==='dark'?'☀ Светлая':'☾ Тёмная'
  const icon=$('.brand svg').cloneNode(true)
  icon.setAttribute('color',value==='dark'?'#BFD8E3':'#00638E')
  icon.setAttribute('width','32')
  icon.setAttribute('height','32')
  $('#favicon').href='data:image/svg+xml,'+encodeURIComponent(icon.outerHTML)
  localStorage.setItem('theme',value)
}
setTheme(localStorage.getItem('theme')||'dark')
$('#theme').onclick=()=>setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark')
presetButtons.forEach((btn,i)=>btn.onclick=()=>{
  if(!catalog)return
  restore(presets[i].parts)
  resetEditing()
  refresh()
})
const sum=parts=>keys.reduce((s,k)=>s+(catalog[k][parts[k]]?.price??0),0)
let options
const filter=$('#compatible')
async function filterChoices(parts,rev){
  const hint=$('#filterHint')
  const active=filter.checked
  if(!active&&!filter.dataset.applied)return
  try{
    const allowed=active?await options:null
    if(active&&!allowed)throw Error('Не удалось проверить замены')
    if(rev!==revision||filter.checked!==active)return
    filter.dataset.applied=active?'yes':''
    for(const key of keys){
      const select=$('#'+key)
      for(const option of select.options){
        const exclude=!!allowed&&!!allowed[key]&&!allowed[key].includes(+option.value)
        option.hidden=exclude&&!option.selected
        option.disabled=exclude
      }
    }
    setText(hint,active?'Показаны подходящие замены и текущий выбор. Для смены платформы выключите фильтр.':'')
  }catch(e){
    if(rev!==revision)return
    filter.checked=false
    await filterChoices(parts,rev)
    hint.textContent=e.message
  }
}
filter.onchange=()=>filterChoices(ids(),revision)
const {identify,openAccount}=setupAccount(()=>{resetEditing();show(false)})
const resetEditing=setupBuilds({identify,openAccount,show,restore,refresh,ids})
init().then(()=>setupComparison({catalog,keys,labels,ids,presets,sum,checkParts,driveName,show,identify}))
  .catch(e=>$('#status').textContent=e.message)


