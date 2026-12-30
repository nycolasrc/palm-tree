const {ipcRenderer}=require('electron')
window.addEventListener('DOMContentLoaded',()=>{
  const input=document.querySelector('input')
  function send(){
    const value=input.value.trim()
    if(!value.startsWith('github_pat_')){input.setCustomValidity('Use um token refinado que comece com github_pat_');input.reportValidity();return}
    input.value=''
    ipcRenderer.send('access-result',value)
  }
  input.oninput=()=>input.setCustomValidity('')
  input.onkeydown=e=>{if(e.key==='Enter')send()}
  document.getElementById('ok').onclick=send
  document.getElementById('cancel').onclick=()=>window.close()
  document.getElementById('help').onclick=()=>ipcRenderer.send('access-help')
})
