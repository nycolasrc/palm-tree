// Validate the Windows controls on a Linux test package without executing an installer.
const {_electron}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
async function run(){
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'palm-stage-'))
  const app=await _electron.launch({executablePath:process.argv[2],args:['--user-data-dir='+profile]})
  try{
    const p=await app.firstWindow()
    p.setDefaultTimeout(12000)
    await app.evaluate(({ipcMain})=>{
      globalThis.calls=[]
      ipcMain.removeHandler('desktop-update')
      ipcMain.handle('desktop-update',(event,action)=>{
        globalThis.calls.push(action)
        if(action==='check')return {status:'ready',tag:'v1.0.0-beta.10',bytes:1048576,background:true}
        if(action==='install'){
          event.sender.send('update-percent',50)
          return new Promise(resolve=>{globalThis.complete=()=>resolve({status:'staged',tag:'v1.0.0-beta.10',rollback:true})})
        }
        return {status:action==='later'?'later':'saving'}
      })
    })
    await p.getByText('Baixando · 50%').waitFor()
    await p.click('#lib-close')
    await p.keyboard.press('n')
    await app.evaluate(()=>globalThis.complete())
    await p.click('#library-open')
    await p.getByText('Atualizar ao fechar',{exact:true}).click()
    await p.getByText(/Atualização agendada/).waitFor()
    await p.getByText('Reiniciar agora').click()
    await p.getByText('Salvando antes de instalar…').waitFor()
    assert.deepEqual(await app.evaluate(()=>globalThis.calls),['check','install','later','restart'])
    console.log('Download em segundo plano, edição e controles OK')
  }finally{await app.close()}
}
run().then(()=>process.exit(0),err=>{console.error(err);process.exit(1)})
