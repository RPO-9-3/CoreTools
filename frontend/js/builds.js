import {$,money,api} from './common.js'

export function setupBuilds({identify,openAccount,show,restore,refresh,ids}){
  let editing=null
  const form=$('#editor form'),input=form.querySelector('input'),submit=form.querySelector('button')
  const box=$('#saved article')
  let saving=false
  function reset(){
    editing=null
    input.value=''
    submit.textContent='Сохранить сборку'
    $('#cancelEdit').hidden=true
  }
  $('#cancelEdit').onclick=()=>{reset();input.focus()}
  form.onsubmit=async e=>{
    e.preventDefault()
    if(submit.disabled||saving)return
    saving=true
    const name=input.value.trim(),parts=ids(),id=editing
    try{
      if(!await identify())return openAccount('save')
      if(!name){
        $('#msg').textContent='Введите название сборки'
        return input.focus()
      }
      const result=await api(id?'builds/'+id:'builds',{name,parts},id?'PUT':'POST')
      if(editing===id&&input.value.trim()===name){
        reset()
        $('#msg').textContent=(id?'Изменения сохранены':'Сохранено в «Мои сборки»')+' · '+result.name
      }
    }catch(error){$('#msg').textContent=error.message}
    finally{saving=false}
  }
  const dialog=$('#manage')
  async function manage(item,action){
    const deleting=action==='Удалить'
    const field=$('#newName')
    field.hidden=deleting
    field.required=!deleting
    field.value=action==='Копировать'?item.name.slice(0,27)+' (копия)':item.name
    $('#manageTitle').textContent=action+' сборку'+(deleting?'?':'')
    $('#manageHint').textContent=deleting?'«'+item.name+'» будет удалена без возможности восстановления.':item.name
    $('#confirmAction').textContent=action
    $('#confirmAction').classList.toggle('danger',deleting)
    $('#manageError').textContent=''
    $('#manage form').onsubmit=async e=>{
      e.preventDefault()
      const copy=action==='Копировать'
      const path=copy?'builds':'builds/'+item.id
      try{
        await api(path,deleting?null:{name:field.value,parts:item.parts},deleting?'DELETE':copy?'POST':'PUT')
        if(!copy&&editing===item.id)reset()
        dialog.close()
        await list()
      }catch(err){$('#manageError').textContent=err.message}
    }
    dialog.showModal()
    if(!deleting)field.select()
  }
  $('#cancelAction').onclick=()=>dialog.close()
  async function list(){
    if(!await identify())return openAccount('list')
    show(true)
    box.textContent='Загрузка…'
    try{
      const items=await api('builds')
      box.textContent=items.length?'':'Пока нет сохранённых сборок'
      for(const item of items){
        const row=document.createElement('div')
        row.className='row savedRow'
        row.innerHTML='<span></span><b></b><div class="actions"></div>'
        row.firstChild.textContent=item.name
        row.children[1].textContent=money(item.total)
        for(const label of ['Открыть','Переименовать','Копировать','Удалить']){
          const button=document.createElement('button')
          button.textContent=label
          button.onclick=()=>{
            if(label!=='Открыть')return manage(item,label)
            restore(item.parts)
            editing=item.id
            input.value=item.name
            submit.textContent='Сохранить изменения'
            $('#cancelEdit').hidden=false
            show(false)
            refresh()
          }
          row.lastChild.append(button)
        }
        box.append(row)
      }
    }catch(err){box.textContent=err.message}
  }
  $('#list').onclick=list
  return reset
}




