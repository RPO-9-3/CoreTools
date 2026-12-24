const {Pool}=require('pg')
const config=process.env.DATABASE_URL?{connectionString:process.env.DATABASE_URL}:require('../data/connection.json')
const schema=process.env.CORE_TEST_SCHEMA
if(schema&&!/^coretest_[a-f0-9]{16}$/.test(schema))throw Error('Invalid schema')
const pool=new Pool({...config,connectionTimeoutMillis:5000,...(schema?{options:'-c search_path='+schema}:{})})
pool.on('error',err=>console.error(err.message))
const query=(sql,args)=>pool.query(sql,args)
module.exports={
  init:()=>query(`
    CREATE TABLE IF NOT EXISTS users(
      id serial PRIMARY KEY, login text UNIQUE NOT NULL, salt text NOT NULL, hash text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS builds(
      id serial PRIMARY KEY, user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name text NOT NULL CHECK(length(name) BETWEEN 1 AND 36),
      parts jsonb NOT NULL, total integer NOT NULL CHECK(total>=0), UNIQUE(user_id,name)
    );
  `),
  user:async login=>(await query('SELECT * FROM users WHERE login=$1',[login])).rows[0],
  register:async(login,salt,hash)=>(await query('INSERT INTO users(login,salt,hash) VALUES($1,$2,$3) RETURNING id',[login,salt,hash])).rows[0],
  list:async user=>(await query('SELECT id,name,parts,total FROM builds WHERE user_id=$1 ORDER BY id DESC',[user])).rows,
  create:async(user,name,parts,total)=>(await query('INSERT INTO builds(user_id,name,parts,total) VALUES($1,$2,$3,$4) RETURNING id',[user,name,parts,total])).rows[0].id,
  edit:async(user,id,name,parts,total)=>(await query('UPDATE builds SET name=$1,parts=$2,total=$3 WHERE id=$4 AND user_id=$5',[name,parts,total,id,user])).rowCount,
  remove:async(user,id)=>(await query('DELETE FROM builds WHERE id=$1 AND user_id=$2',[id,user])).rowCount
}
