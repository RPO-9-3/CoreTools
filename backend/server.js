const http=require('node:http')
const fs=require('node:fs')

const frontend=require('node:path').join(__dirname,'..','frontend')

const db=require('./database')
const auth=require('./auth')
const catalog=require('./catalog.json')

const publicHost=process.env.RENDER_EXTERNAL_HOSTNAME
const port=Number(process.env.PORT||process.env.CORE_PORT||8765)
const hosts=publicHost?[publicHost]:['127.0.0.1:'+port,'localhost:'+port]
const pages=new Map([['/','index.html'],['/style.css','style.css']])
for(const f of fs.readdirSync(frontend+'/js')){
  if(f.endsWith('.js'))pages.set('/js/'+f,'js/'+f)
}
async function handle(req,res){
  function send(status,data){
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'})
    res.end(JSON.stringify(data))
  }
  res.setHeader('Cache-Control','no-store')
  const path=req.url, method=req.method
  if(path==='/healthz'&&method==='GET'){
    try{
      const response=await fetch('http://127.0.0.1:8766/health',{signal:AbortSignal.timeout(2000)})
      if(response.ok&&await db.ready())return send(200,{status:'ok'})
    }catch{}
    return send(503,{status:'unavailable'})
  }
  if(!hosts.includes(req.headers.host))return send(403,{error:'Неверный адрес'})
  if(req.headers.origin&&req.headers.origin!==(publicHost?'https://':'http://')+req.headers.host)return send(403,{error:'Неверный источник'})
  const {token,user}=auth.session(req)
  const match=path.match(/^\/api\/builds\/([1-9]\d*)$/)
  const id=match?Number(match[1]):null
  if((match||path==='/api/builds')&&!user)return send(401,{error:'Войдите в профиль'})
  if(method==='GET'){
    if(path==='/favicon.ico'){res.writeHead(204);return res.end()}
    if(pages.has(path)){
      const file=pages.get(path)
      const mime=file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html'
      res.setHeader('Content-Type',mime+'; charset=utf-8')
      return res.end(fs.readFileSync(frontend+'/'+file))
    }
    if(path==='/api/me')return send(200,{user:user?.login??null})
    if(path==='/api/catalog')return send(200,catalog)
    if(path==='/api/builds')return send(200,await db.list(user.id))
  }
  const missing=()=>send(404,{error:'Сборка не найдена'})
  if(match&&method==='DELETE')return await db.remove(user.id,id)?send(200,{id}):missing()
  const isAuth=['/api/register','/api/login','/api/logout'].includes(path)
  if(!(match&&method==='PUT')&&!(method==='POST'&&(isAuth||['/api/builds','/api/check','/api/options'].includes(path))))
    return send(404,{error:'Нет маршрута'})
  if(req.headers['content-type']!=='application/json') return send(415,{error:'Нужен JSON'})
  let data
  try{
    let body=''
    req.setEncoding('utf8')
    for await(const chunk of req){
      body+=chunk
      if(body.length>2048) return send(413,{error:'Превышен размер'})
    }
    data=JSON.parse(body)
    if(!data) throw Error()
  }catch{return send(400,{error:'Ошибка JSON'})}
  if(isAuth)return auth.handle(path,data,token,res,send)
  const action=path==='/api/options'?'options':'check'
  let result
  try{
    const reply=await fetch('http://127.0.0.1:8766/'+action,{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(data.parts??{}),signal:AbortSignal.timeout(2500)})
    if(reply.status===400)return send(400,{error:'Некорректная сборка'})
    if(!reply.ok)throw Error()
    result=await reply.json()
    if(path==='/api/check'||path==='/api/options')return send(200,result)
  }catch{return send(503,{error:'Сервис проверки недоступен'})}
  if(result.errors.length)return send(422,{error:'Исправьте несовместимость'})
  const name=typeof data.name==='string'?data.name.trim():''
  if(!name||name.length>36)return send(400,{error:'Введите название до 36 символов'})
  try{
    if(match){
      if(!await db.edit(user.id,id,name,data.parts,result.total))return missing()
      return send(200,{id,name,total:result.total})
    }
    const created=await db.create(user.id,name,data.parts,result.total)
    return send(201,{id:created,name,total:result.total})
  }catch(err){
    if(err.code==='23505')return send(409,{error:'Название уже занято'})
    throw err
  }
}
const server=http.createServer((req,res)=>handle(req,res).catch(err=>{
  console.error(err.message)
  res.writeHead(500,{'Content-Type':'application/json'})
  res.end(JSON.stringify({error:'Ошибка сервера'}))
}))
db.init().then(()=>server.listen(port,publicHost?'0.0.0.0':'127.0.0.1',()=>console.log('CoreTools port '+port))).catch(err=>{console.error(err.message);process.exit(1)})
