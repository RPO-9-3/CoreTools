import {$,api} from './common.js'
export function setupAccount(onLogout){
  const account=$('#account'), credentials=$('#credentials')
  let currentUser=null, action='', registering=false
  function setUser(user){
    currentUser=user
    const label=user?'Профиль · '+user:'Вход или регистрация'
    $('#profile').title=label
    $('#profile').setAttribute('aria-label',label)
    $('#profile').classList.toggle('signed',!!user)
  }
  async function identify(){
    const {user}=await api('me')
    setUser(user)
    return user
  }
  function renderAccount(){
    $('#authError').textContent=''
    credentials.hidden=!!currentUser
    $('#switchAuth').hidden=!!currentUser
    $('#logout').hidden=!currentUser
    $('#accountTitle').textContent=currentUser?'Мой профиль':registering?'Регистрация':'Вход в профиль'
    $('#reason').textContent=currentUser|| (action==='save'?'Войдите или создайте профиль, чтобы сохранить сборку.':action==='list'?'Войдите, чтобы открыть свои сборки.':'Сохраняйте свои сборки и сравнивайте их.')
    $('#switchAuth').textContent=registering?'Уже есть профиль? Войти':'Нет профиля? Зарегистрироваться'
    credentials.elements.password.autocomplete=registering?'new-password':'current-password'
    $('#credentials button').textContent=registering?'Создать профиль':'Войти'
  }
  function openAccount(next=''){
    action=next
    registering=false
    credentials.reset()
    renderAccount()
    account.showModal()
    if(!currentUser)credentials.elements.login.focus()
  }
  $('#profile').onclick=async()=>{await identify();openAccount()}
  $('.dismiss').onclick=()=>account.close()
  $('#switchAuth').onclick=()=>{registering=!registering;renderAccount()}
  credentials.onsubmit=async e=>{
    e.preventDefault()
    const submit=$('#credentials button')
    submit.disabled=true
    try{
      const result=await api(registering?'register':'login',Object.fromEntries(new FormData(credentials)))
      setUser(result.user)
      credentials.reset()
      if(!account.open)return
      account.close()
      if(action==='save')$('form').requestSubmit()
      if(action==='list')$('#list').click()
      if(!$('#duel').hidden)$('#compare').click()
    }catch(err){$('#authError').textContent=err.message}
    finally{submit.disabled=false}
  }
  $('#logout').onclick=async()=>{
    await api('logout',{})
    setUser(null)
    account.close()
    $('#saved article').replaceChildren()
    $('#versus').replaceChildren()
    $('form input').value=''
    $('#msg').textContent=''
    onLogout()
  }
  identify().catch(()=>setUser(null))
  
  
  
  
  
  
  return {identify,openAccount}
}
