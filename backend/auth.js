const crypto=require('node:crypto')
const db=require('./database')
const sessions=new Map()
const secure=process.env.RENDER_EXTERNAL_HOSTNAME?'; Secure':''
const ttl=86400000
function derive(password,salt){
  return new Promise((resolve,reject)=>crypto.scrypt(password,salt,64,(err,key)=>err?reject(err):resolve(key)))
}

function session(req){
  const token=req.headers.cookie?.match(/(?:^|; *)pcb_session=([a-f0-9]{64})/)?.[1]
  const current=sessions.get(token)
  return {token,user:current&&current.until>Date.now()?current.user:null}
}
setInterval(()=>{
  for(const [key,value] of sessions)if(value.until<=Date.now())sessions.delete(key)
},60000).unref()

async function handle(path,data,token,res,send){
  if(path==='/api/logout'){
    sessions.delete(token)
    res.setHeader('Set-Cookie','pcb_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'+secure)
    return send(200,{user:null})
  }
  if(path==='/api/register'||path==='/api/login'){
    const login=typeof data.login==='string'?data.login.trim().toLowerCase():''
    if(!/^[a-zа-яё0-9_.-]{3,30}$/u.test(login))return send(400,{error:'Логин от 3 до 30 символов. Используйте буквы, цифры, точку, дефис или _'})
    if(typeof data.password!=='string'||data.password.length<8||data.password.length>128)return send(400,{error:'Пароль от 8 до 128 символов'})
    let existing=await db.user(login)
    const salt=existing?.salt||crypto.randomBytes(16).toString('hex')
    try{
      const hash=await derive(data.password,salt)
      if(path==='/api/register'){
        existing=await db.register(login,salt,hash.toString('hex'))
      }else if(!existing||!crypto.timingSafeEqual(hash,Buffer.from(existing.hash,'hex'))){
        return send(401,{error:'Неверный логин или пароль'})
      }
    }catch(err){
      if(err.code==='23505')return send(409,{error:'Логин уже занят'})
      return send(500,{error:'Ошибка профиля'})}
    sessions.delete(token)
    const id=crypto.randomBytes(32).toString('hex')
    sessions.set(id,{user:{id:existing.id,login},until:Date.now()+ttl})
    res.setHeader('Set-Cookie','pcb_session='+id+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400'+secure)
    return send(200,{user:login})
  }
}
module.exports={session,handle}
