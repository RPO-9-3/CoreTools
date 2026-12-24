const assert = require('node:assert/strict')
const http = 'http://127.0.0.1:'+(process.env.CORE_PORT||8765)+'/api/'
const base = {cpu:0,board:0,ram:0,gpu:0,ssd:0,psu:0}
async function check(parts, status=200){
  const res = await fetch(http+'check',{
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({parts})
  })
  assert.equal(res.status,status)
  return res.json()
}
async function run(){
  assert.deepEqual(await check(base),{total:114894,load:290,minimum:400,errors:[]})
  assert.match((await check({...base,cpu:1})).errors[0],/AM5/)
  assert.match((await check({...base,ram:2})).errors[0],/DDR4/)
  assert.match((await check({...base,gpu:2})).errors[0],/650/)
  assert.deepEqual((await check({...base,gpu:2,psu:1})).errors,[])
  await check({...base,ssd:-1},400)
  await check({},400)
  assert.equal((await check({...base,drive2:0})).total,121193)
  assert.equal((await check({...base,drive2:10})).total,129884)
  assert.equal((await check({...base,ssd:10,drive2:11})).total,138575)
  await check({...base,drive2:99},400)
  await check({...base,board:11},400)
  assert.deepEqual((await check({...base,board:7,drive2:10})).errors,[])
  assert.match((await check({...base,board:7,ssd:1,drive2:2})).errors[0],/только 1/)
  assert.deepEqual((await check({...base,ssd:1,drive2:2})).errors,[])
  await check({...base,cooler:5},400)
  assert.deepEqual(await check({...base,cooler:2}),{total:117584,load:293,minimum:400,errors:[]})
  assert.deepEqual(await check({...base,cooler:3}),{total:121184,load:300,minimum:400,errors:[]})
  assert.match((await check({...base,cpu:3,cooler:1})).errors.join(' '),/Охлаждение/)
  await check({...base,case:5},400)
  const compact={...base,case:1,cooler:1}
  assert.equal((await check(compact)).total,119474)
  assert.match((await check({...compact,gpu:1})).errors.join(' '),/видеокарты/)
  assert.match((await check({...compact,cooler:2})).errors.join(' '),/Высота кулера/)
  assert.match((await check({...compact,cooler:3})).errors.join(' '),/СЖО 240/)
  assert.match((await check({...compact,board:5})).errors.join(' '),/Плата ATX/)
  const longCard={...base,gpu:2,psu:3,case:2,cooler:4}
  const front=await check(longCard)
  assert.deepEqual(front.fit,{gpuLimit:320,mount:'спереди'})
  assert.match(front.errors.join(' '),/передней СЖО/)
  const top=await check({...longCard,cooler:3})
  assert.deepEqual(top.fit,{gpuLimit:378,mount:'сверху'})
  assert.deepEqual(top.errors,[])
  assert.deepEqual((await check({...longCard,case:4})).errors,[])
  console.log('Проверки расчёта и габаритов пройдены')
}
run().catch(error=>{console.error(error);process.exitCode=1})









