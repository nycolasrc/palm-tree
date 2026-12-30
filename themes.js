(()=>{
  const root=document.documentElement, key='palm-theme-v1';
  const valid=value=>['classic','glass','space'].includes(value);
  let saved;
  try{saved=localStorage.getItem(key)}catch{}
  const preview=new URLSearchParams(location.search).get('theme');
  root.dataset.theme=valid(preview)?preview:valid(saved)?saved:'classic';
  document.addEventListener('DOMContentLoaded',()=>{
    const picker=document.getElementById('theme-picker');
    const options=picker.querySelectorAll('[data-choice]');
    function sync(){
      for(const button of options)button.setAttribute('aria-pressed',String(button.dataset.choice===root.dataset.theme));
    }
    for(const trigger of document.querySelectorAll('[data-themes]')){
      trigger.onclick=()=>{
        document.getElementById('more-actions').hidePopover();
        sync();
        picker.showModal();
        picker.querySelector('[aria-pressed=true]').focus();
      };
    }
    for(const button of options)button.onclick=()=>{
      root.dataset.theme=button.dataset.choice;
      sync();
      picker.close();
      try{localStorage.setItem(key,root.dataset.theme)}
      catch{PalmUI.notice('Tema aplicado apenas nesta sessão.')}
      if(valid(preview)&&location.protocol!=='palm:'){
        const url=new URL(location.href);
        url.searchParams.delete('theme');
        history.replaceState(history.state,'',url);
      }
    };
    picker.onclick=e=>{
      if(e.target!==picker)return;
      const r=picker.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)picker.close();
    };
    window.addEventListener('storage',e=>{
      if(e.key===key){root.dataset.theme=valid(e.newValue)?e.newValue:'classic';sync()}
    });
  });
})();
