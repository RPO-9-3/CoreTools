const fs=require('node:fs')
const {execFileSync}=require('node:child_process')
const {Client}=require('pg')

const bin=process.env.PG_BIN||'C:/Program Files/PostgreSQL/19/bin'
const run=(cmd,...args)=>execFileSync(bin+'/'+cmd+'.exe',args,{stdio:'inherit'})

async function main(){
  if(process.env.DATABASE_URL)return
  process.chdir(require('node:path').join(__dirname,'..'))
  fs.mkdirSync('data',{recursive:true})
  const file='data/connection.json'
  const dir='data/pg'
  if(process.argv.includes('--stop'))return run('pg_ctl','-D',dir,'stop')
  if(!fs.existsSync(file)){
    if(fs.existsSync(dir+'/PG_VERSION'))throw Error('Missing '+file)
    fs.writeFileSync(file,JSON.stringify({host:'127.0.0.1',port:55432,user:'coretools',database:'coretools',password:require('node:crypto').randomBytes(32).toString('hex')}),{flag:'wx'})
  }
  const config=JSON.parse(fs.readFileSync(file))
  if(!fs.existsSync(dir+'/PG_VERSION')){
    const tmp='data/setup.tmp'
    fs.writeFileSync(tmp,config.password+'\n',{flag:'wx'})
    try{run('initdb','-D',dir,'-U',config.user,'-A','scram-sha-256','--pwfile='+tmp,'--locale=C','-E','UTF8')}
    finally{fs.unlinkSync(tmp)}
  }
  try{run('pg_ctl','-D',dir,'status')}
  catch{
    const log=fs.openSync('data/postgres.log','a')
    const child=require('node:child_process').spawn(bin+'/postgres.exe',['-D',dir,'-h',config.host,'-p',String(config.port)],{
      detached:true,windowsHide:true,stdio:['ignore',log,log]
    })
    fs.closeSync(log)
    child.unref()
    for(let i=0;i<100;i++){
      await new Promise(resolve=>setTimeout(resolve,150))
      if(child.exitCode!==null)throw Error('Check data/postgres.log')
      if(require('node:child_process').spawnSync(bin+'/pg_isready.exe',['-h',config.host,'-p',String(config.port),'-U',config.user,'-d','postgres']).status===0)break
    }
  }
  const admin=new Client({...config,database:'postgres'})
  await admin.connect()
  try{
    if(!(await admin.query("SELECT 1 FROM pg_database WHERE datname='coretools'")).rowCount)
      await admin.query('CREATE DATABASE coretools')
  }finally{await admin.end()}
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
