import {$,money} from './common.js'
const modal=$('dialog')
function storeRows(item){
  const q=encodeURIComponent(item.name.replaceAll(' · ',' '))
  const stores=[
    {name:'DNS',url:item.source,price:item.estimated||item.type==='HDD'?null:item.price,direct:true},
    {name:'Ситилинк',url:'https://www.citilink.ru/search/?text='+q},
    {name:'М.Видео',url:'https://www.mvideo.ru/product-list-page?q='+q},
    {name:'Ozon',url:'https://www.ozon.ru/search/?text='+q}
  ]
  return stores.map(store=>({...store,...item.offers?.[store.name]}))
    .sort((a,b)=>(a.price??Infinity)-(b.price??Infinity))
}

export function openStores(item){
  const box=$('#modal')
  const stores=storeRows(item)
  const prices=stores.filter(s=>s.price>0)
  const rated=stores.filter(s=>s.rating&&s.reviews)
  const count=rated.reduce((n,s)=>n+s.reviews,0)
  box.innerHTML='<h2>Где купить</h2><p></p><div id="reviews"></div><div id="shops"></div><small></small>'
  box.querySelector('p').textContent=item.name
  if(count){
    const average=rated.reduce((n,s)=>n+s.rating*s.reviews,0)/count
    $('#reviews').textContent='★ '+average.toFixed(1)+'  ·  Отзывов: '+count+'  ·  '+rated.map(s=>s.name).join(' и ')
    $('#reviews').title='Средняя оценка с учётом числа отзывов'
  }
  for(const s of stores){
    const link=document.createElement('a')
    link.href=s.url
    link.target='_blank'
    link.rel='noopener noreferrer'
    const title=document.createElement('div')
    title.textContent=s.name
    if(s.rating){
      const rating=document.createElement('small')
      rating.textContent=' ★ '+s.rating.toFixed(1)
      rating.title='Отзывов: '+s.reviews
      title.append(rating)
    }
    const action=document.createElement('span')
    action.textContent=(s.price?money(s.price):(s.direct||s.rating)?'К товару':'Найти модель')+' ↗'
    if(prices.length>1&&s.price===prices[0].price&&s.price<prices.at(-1).price){
      link.className='best'
      const tag=document.createElement('small')
      tag.textContent='Лучшая цена'
      action.append(tag)
    }
    link.append(title,action)
    $('#shops').append(link)
  }
  box.lastElementChild.textContent=item.estimated?'Ориентировочная цена — '+money(item.price)+'. Уточните цену и наличие в магазине. Проверьте крепление и габариты корпуса.':(prices.length>1?'Цены из открытых карточек и сборок за 2026 год, без доставки. ':'Цена из магазина «'+prices[0].name+'». ')+
    'Уточните цену и наличие в своём городе.'
  modal.showModal()
}
