// Runs outside the UI thread. Renderer input is data only, never a pathname or SQL.
const {DatabaseSync}=require('node:sqlite')
const {createHash}=require('node:crypto')
const {deflateRawSync,inflateRawSync}=require('node:zlib')
const fs=require('node:fs')
const path=require('node:path')
const hash=s=>createHash('sha256').update(s).digest('hex')
const filePattern=/^backup-\d{4}-\d\d-\d\d\.sqlite$/
function vault(dir){
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const file=path.join(dir,'library.sqlite')
  let db
  function open(){
    if(db)return db
    const conn=new DatabaseSync(file)
    try{
      conn.exec(`PRAGMA synchronous=FULL;
        CREATE TABLE IF NOT EXISTS blocks(hash TEXT PRIMARY KEY, bytes BLOB NOT NULL);
        CREATE TABLE IF NOT EXISTS versions(seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT,revision INTEGER,
          stamp INTEGER, name TEXT, saved INTEGER, body TEXT, digest TEXT, content TEXT);
        CREATE INDEX IF NOT EXISTS byTree ON versions(id,seq);
        CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);`)
      db=conn
      return db
    }catch(e){conn.close();throw e}
  }
  const backups=()=>fs.readdirSync(dir).filter(n=>filePattern.test(n)).sort().reverse()
  const latest=id=>open().prepare('SELECT * FROM versions WHERE id=? ORDER BY seq DESC LIMIT 1').get(id)
  function transaction(task){
    open().exec('BEGIN IMMEDIATE')
    try{const result=task();db.exec('COMMIT');return result}
    catch(e){db.exec('ROLLBACK');throw e}
  }
  function save({row,assets}){
    if(typeof row?.id!=='string'||typeof row.data!=='string'||!Number.isSafeInteger(row.revision))throw Error('Tree inválida')
    const old=latest(row.id)
    if(old&&old.revision>row.revision&&old.stamp>=row.updated)throw Error('Versão antiga')
    return transaction(()=>{
      const find=db.prepare('SELECT 1 FROM blocks WHERE hash=?')
      const add=db.prepare('INSERT INTO blocks VALUES(?,?)')
      function put(text){
        const key=hash(text)
        if(!find.get(key))add.run(key,deflateRawSync(text,{level:2}))
        return key
      }
      // Split near JSON boundaries so inserting text does not shift all later blocks.
      function pack(text){
        const keys=[]
        for(let i=0;i<text.length;){
          let end=i+65536
          if(end<text.length){
            const next=text.slice(end,end+8192).indexOf('},"')
            if(next>=0)end+=next+2
            if(/[\uD800-\uDBFF]/.test(text[end-1]))end++
          }
          keys.push(put(text.slice(i,end)))
          i=end
        }
        return keys
      }
      // Isolate inline card pictures too, independent of their position in JSON.
      function encode(entry){
        const keys=[]
        let start=0
        for(const match of entry.data.matchAll(/"data:image\/[^"]+"/g)){
          keys.push(...pack(entry.data.slice(start,match.index)),put(match[0]))
          start=match.index+match[0].length
        }
        for(const key of pack(entry.data.slice(start)))keys.push(key)
        return {...entry,data:keys}
      }
      let bank=[]
      if(row.assetCount){
        if(assets)bank=assets.map(put)
        else if(old&&old.revision===row.revision-1&&hash(old.body)===old.digest)bank=JSON.parse(old.body).bank
        if(bank.length!==row.assetCount)throw Error('Imagens ausentes')
      }
      const record=encode(row)
      record.history=(row.history||[]).map(encode)
      const body=JSON.stringify({record,bank})
      const content=hash(JSON.stringify([record.data,bank]))
      if(old?.content===content)db.prepare('DELETE FROM versions WHERE seq=?').run(old.seq)
      db.prepare('INSERT INTO versions(id,revision,stamp,name,saved,body,digest,content) VALUES(?,?,?,?,?,?,?,?)')
        .run(row.id,row.revision,row.updated,row.name,Date.now(),body,hash(body),content)
      db.prepare('DELETE FROM versions WHERE id=? AND seq NOT IN (SELECT seq FROM versions WHERE id=? ORDER BY seq DESC LIMIT 8)').run(row.id,row.id)
    })
  }
  function read(conn,seq){
    const item=conn.prepare('SELECT body,digest FROM versions WHERE seq=?').get(seq)
    if(!item||hash(item.body)!==item.digest)throw Error('Versão inválida')
    const {record,bank}=JSON.parse(item.body)
    const find=conn.prepare('SELECT bytes FROM blocks WHERE hash=?')
    function get(key){
      const text=inflateRawSync(find.get(key).bytes).toString()
      if(hash(text)!==key)throw Error('Bloco inválido')
      return text
    }
    for(const v of [record,...record.history])v.data=v.data.map(get).join('')
    return {record,assets:bank.map(get)}
  }
  let lastDay
  const day=()=>new Date().toISOString().slice(0,10)
  function snapshot(){
    const date=day(),dest=path.join(dir,'backup-'+date+'.sqlite')
    if(fs.existsSync(dest)){lastDay=date;return}
    const temp=dest+'.part'
    fs.rmSync(temp,{force:true})
    open().prepare('VACUUM INTO ?').run(temp)
    fs.renameSync(temp,dest)
    lastDay=date
    for(const name of backups().slice(3))fs.unlinkSync(path.join(dir,name))
  }
  return function run({action,row,assets,folders,source,seq,ids,purged=[]}){
    if(action==='backups')return backups()
    if(action==='save'){
      save({row,assets})
      if(lastDay&&lastDay!==day())snapshot()
      return
    }
    if(action==='index')return open().prepare('SELECT id,revision,stamp FROM versions WHERE seq IN (SELECT max(seq) FROM versions GROUP BY id)').all()
    if(action==='sync'){
      if(!Array.isArray(ids)||!Array.isArray(folders))throw Error('Índice inválido')
      transaction(()=>{
        db.prepare("INSERT OR REPLACE INTO settings VALUES('folders',?)").run(JSON.stringify(folders))
        // Keep missing Trees recoverable, but exclude them from normal library restores.
        db.prepare("INSERT OR REPLACE INTO settings VALUES('live',?)").run(JSON.stringify(ids))
        const live=new Set(ids)
        const remove=db.prepare('DELETE FROM versions WHERE id=?')
        for(const id of purged)if(!live.has(id))remove.run(id)
        if(!purged.length&&lastDay===day())return
        const used=new Set()
        for(const {body,digest} of db.prepare('SELECT body,digest FROM versions').iterate()){
          if(hash(body)!==digest)throw Error('Manifesto inválido')
          const {bank,record}=JSON.parse(body)
          for(const key of bank)used.add(key)
          for(const v of [record,...record.history])for(const key of v.data)used.add(key)
        }
        const drop=db.prepare('DELETE FROM blocks WHERE hash=?')
        for(const {hash:key} of db.prepare('SELECT hash FROM blocks').all())if(!used.has(key))drop.run(key)
      })
      if(ids.length)snapshot()
      return
    }
    if(!['list','read'].includes(action))throw Error('Operação inválida')
    if(source&&!backups().includes(source))throw Error('Backup inválido')
    const conn=source?new DatabaseSync(path.join(dir,source),{readOnly:true}):open()
    try{
      if(action==='read')return read(conn,seq)
      const setting=key=>JSON.parse(conn.prepare('SELECT value FROM settings WHERE key=?').get(key)?.value||'[]')
      return {folders:setting('folders'),live:setting('live'),versions:conn.prepare('SELECT seq,id,name,saved FROM versions ORDER BY seq DESC').all()}
    }finally{if(source)conn.close()}
  }
}
module.exports={vault}
const {parentPort,workerData}=require('node:worker_threads')
if(parentPort){
  const run=vault(workerData)
  parentPort.on('message',({id,request})=>{
    try{parentPort.postMessage({id,result:run(request)})}
    catch(error){parentPort.postMessage({id,error:error.message})}
  })
}
