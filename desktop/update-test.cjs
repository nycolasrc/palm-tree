const {test}=require('node:test')
const assert=require('node:assert/strict')
const {select,download}=require('./updates.cjs')
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const asset={state:'uploaded',name:'PalmTree-Setup-x64.exe',id:42,size:3,
  digest:'sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'}
const row=tag_name=>({tag_name,assets:[asset]})
test('compara versões numericamente e respeita canal, plataforma e rascunhos',()=>{
  const rows=[row('v1.0.0-beta.4'),row('v1.0.0-beta.10'),{...row('v2.0.0'),draft:true}]
  assert.equal(select(rows,'1.0.0-beta.3','win32').tag,'v1.0.0-beta.10')
  assert.equal(select(rows,'1.0.0-beta.10','win32'),null)
  assert.equal(select(rows,'1.0.0-beta.3','linux'),null)
  rows.push(row('v1.0.0'),row('v1.1.0-beta.1'))
  assert.equal(select(rows,'1.0.0','win32'),null)
  assert.equal(select(rows,'1.0.0-beta.10','win32').tag,'v1.1.0-beta.1')
  assert.throws(()=>select([{...row('v2.0.0'),assets:[{...asset,digest:null}]}],'1.0.0','win32'),/integrity/)
})
test('verifica arquivo, não repassa token no redirecionamento e rejeita corrupção',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'palm-test-'))
  t.after(()=>fs.rm(dir,{recursive:true,force:true}))
  let data='abc'
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(String(url).startsWith('https://api.github.com/')){
      assert.equal(options.headers.Authorization,'Bearer dummy')
      return Response.redirect('https://release-assets.githubusercontent.com/test',302)
    }
    assert.equal(options.headers,undefined)
    return new Response(data)
  })
  const file=await download(asset,'dummy',dir,()=>{})
  assert.equal(await fs.readFile(file,'utf8'),'abc')
  await fs.unlink(file)
  data='abd'
  await assert.rejects(download(asset,'dummy',dir,()=>{}),/integrity/)
  assert.deepEqual(await fs.readdir(dir),[])
})
