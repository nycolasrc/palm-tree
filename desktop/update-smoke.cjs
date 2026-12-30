const {_electron}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const os=require('node:os')
async function run(){
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'palm-updates-'))
  const app=await _electron.launch({executablePath:process.argv[2],args:['--user-data-dir='+profile]})
  const p=await app.firstWindow()
  p.setDefaultTimeout(10000)
  await p.waitForSelector('#launch-home[open]')
  await app.evaluate(({dialog})=>{
    globalThis.fetch=async()=>new Response(null,{status:404})
    dialog.showMessageBox=async()=>({response:0})
  })
  const button=p.locator('#launch-update')
  const prompt=app.waitForEvent('window',{timeout:10000})
  await button.click()
  const access=await prompt
  await access.fill('input','github_pat_dummy')
  await app.evaluate(()=>{
    globalThis.fetch=async(url,options)=>{
      if(options.headers.Authorization!=='Bearer github_pat_dummy')return new Response(null,{status:403})
      if(String(url).includes('/assets/'))return new Response('abc')
      return Response.json([{tag_name:'v99.0.0',assets:[{state:'uploaded',name:'PalmTree-amd64.deb',id:42,size:3,
        digest:'sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'}]}])
    }
  })
  await access.click('#ok')
  await p.getByText('Baixar e instalar',{exact:true}).click()
  await p.getByText('Atualização cancelada.',{exact:true}).waitFor()
  await app.evaluate(({dialog,shell})=>{
    dialog.showMessageBox=async()=>({response:1})
    dialog.showErrorBox=()=>{}
    shell.openPath=async file=>{globalThis.opened=file;return 'Falha simulada'}
  })
  await button.click()
  await p.getByText('Baixar e instalar',{exact:true}).click()
  await p.getByText('Tente verificar novamente.').waitFor()
  const file=await app.evaluate(()=>globalThis.opened)
  assert.equal(path.basename(file),'PalmTree-amd64.deb')
  assert.equal(fs.existsSync(file),false)
  await app.evaluate(()=>{globalThis.fetch=async()=>Response.json([])})
  await button.click()
  await p.getByText('Você já tem a versão mais recente.').waitFor()
  await app.evaluate(()=>{globalThis.fetch=async()=>{throw Error('offline')}})
  await button.click()
  await p.getByText(/Não foi possível acessar o GitHub/).waitFor()
  assert.equal(await button.isEnabled(),true)
  console.log('Acesso, download simulado, cancelamento, versão atual e modo offline OK')
  await app.close()
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
