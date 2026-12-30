const {test}=require('node:test')
const assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {vault}=require('./vault.cjs')
function setup(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'trees-'))
  const run=vault(dir)
  const row={name:'Palmeira',id:'abc',revision:1,updated:1,data:'x'.repeat(65535)+'🌴'+'y'.repeat(2000),assetCount:1,history:[]}
  run({action:'save',row,assets:['image']})
  return {dir,run,row,db:new DatabaseSync(path.join(dir,'library.sqlite'))}
}
test('reutiliza blocos e banco, limita revisões e rejeita transação incompleta',()=>{
  const {db,run,row}=setup()
  const count=()=>db.prepare('SELECT count(*) AS n FROM blocks').get().n
  assert.equal(count(),3)
  assert.equal(run({action:'read',seq:1}).record.data,row.data)
  for(let revision=2;revision<=12;revision++)run({action:'save',row:{...row,revision,data:row.data+revision}})
  assert.equal(count(),14)
  run({action:'sync',ids:['abc'],folders:['Estudo']})
  assert.equal(count(),10)
  assert.equal(run({action:'list'}).versions.length,8)
  assert.throws(()=>run({action:'save',row:{...row,revision:13,assetCount:2}}))
  assert.equal(run({action:'index'})[0].revision,12)
  assert.deepEqual(run({action:'read',seq:12}).assets,['image'])
})
test('backup independente sobrevive à corrupção e rejeita caminhos externos',()=>{
  const {run,row,db}=setup()
  run({action:'sync',ids:['abc'],folders:['Fotos']})
  const [source]=run({action:'backups'})
  db.exec("UPDATE blocks SET bytes=x'00'")
  assert.throws(()=>run({action:'read',seq:1}))
  assert.throws(()=>run({action:'list',source:'../library.sqlite'}))
  assert.deepEqual(run({action:'list',source}).folders,['Fotos'])
  assert.deepEqual(run({action:'read',seq:1,source}),{record:row,assets:['image']})
})
