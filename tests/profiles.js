// Проверка без записи в базу рабочего сайта. Сервис C# должен быть запущен.
const assert=require('node:assert/strict')
const {Client}=require('pg')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const cwd=require('node:path').join(__dirname,'..')
const schema='coretest_'+require('node:crypto').randomBytes(8).toString('hex')
const admin=new Client(process.env.DATABASE_URL||require('../data/connection.json'))
const url='http://127.0.0.1:8782/api/'
let srv,cookie='',count=0
const parts={cpu:0,board:0,ram:0,gpu:0,ssd:0,psu:0,cooler:2,case:2}
async function start(){
  srv=spawn(process.execPath,['server.js'],{cwd,env:{...process.env,CORE_TEST_SCHEMA:schema,CORE_PORT:'8782'},stdio:['ignore','pipe','inherit']})
  await once(srv.stdout,'data')
  cookie=''
}
async function stop(){
  if(srv&&srv.exitCode===null){
    const done=once(srv,'exit')
    srv.kill()
    await done
  }
  srv=null
}
async function request(endpoint,status,body,method=body?'POST':'GET'){
  const r=await fetch(url+endpoint,{method,headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body)})
  assert.equal(r.status,status,method+' '+endpoint)
  if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
  return r.json()
}
function pass(title){console.log(++count,title)}
async function run(){
  await admin.connect()
  await admin.query('CREATE SCHEMA '+schema)
  await start()
  const a={login:'demo1',password:'only-test-987'}
  const b={...a,login:'demo2'}
  await request('builds',401)
  await request('builds',401,{name:'test',parts})
  pass('Гость не открывает и не сохраняет сборки')
  const options=await request('options',200,{parts})
  assert(options.cpu.includes(0)&&!options.cpu.includes(1)&&!options.gpu.includes(2))
  assert(!options.case.includes(1)&&options.case.includes(2))
  pass('Фильтр сокета и мощности')
  const second=await request('options',200,{parts:{...parts,ssd:1,board:7,drive2:0}})
  assert(second.drive2.includes(10)&&!second.drive2.includes(2))
  pass('Фильтр второго диска')
  await request('register',200,a)
  await request('register',409,a)
  pass('Регистрация и повтор логина')
  await request('builds',422,{name:'Тесный корпус',parts:{...parts,case:1}})
  const first=await request('builds',201,{name:'ПК',parts,total:1})
  assert.equal(first.total,122374)
  await request('builds',409,{name:'ПК',parts})
  pass('Расчёт цены на сервере и запрет дубликата')
  const route='builds/'+first.id
  await request(route,422,{name:'ПК',parts:{...parts,cpu:1}},'PUT')
  pass('Несовместимые изменения отклонены')
  await request(route,200,{name:'Новый',parts:{...parts,drive2:10}},'PUT')
  const [changed]=await request('builds',200)
  assert.equal(changed.parts.case,2)
  assert.equal(changed.parts.cooler,2)
  assert.equal(changed.name,'Новый')
  assert.equal(changed.total,137364)
  pass('Изменение названия и состава')
  const copy=await request('builds',201,{name:'Копия',parts:changed.parts})
  assert.notEqual(copy.id,first.id)
  pass('Независимая копия')
  await request('logout',200,{})
  await request('register',200,b)
  assert.deepEqual(await request('builds',200),[])
  await request(route,404,{name:'test',parts},'PUT')
  await request(route,404,undefined,'DELETE')
  pass('Изоляция двух профилей')
  await stop()
  await start()
  await request('login',200,a)
  assert.equal((await request('builds',200)).length,2)
  pass('Сохранность данных после перезапуска')
  await request('builds/'+copy.id,200,undefined,'DELETE')
  assert.deepEqual(await request('builds',200),[changed])
  pass('Удаление копии без изменения оригинала')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{
  await stop()
  try{await admin.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE')}finally{await admin.end()}
})
