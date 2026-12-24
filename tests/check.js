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
  console.log('Пройдено 19 проверок')
}
run().catch(error=>{console.error(error);process.exitCode=1})









