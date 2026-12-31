// Local only. The editor owns the save queue and the immutable snapshot.
// Use the same atomic revision, folder, summary and image checks as manual saves.
importScripts('core.js?v=beta35');

let last;
function openExisting(name,version){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(name,version);
    req.onupgradeneeded=()=>req.transaction.abort();
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>resolve(req.result);
  });
}

self.onmessage=async({data})=>{
  const {record,assets,expected,historyFrom}=data;
  const {saveId}=record;
  let db;
  try{
    if(historyFrom){
      if(last?.id!==record.id||last.saveId!==historyFrom){
        postMessage({saveId,fallback:true});
        return;
      }
      record.history=last.history;
    }
    db=await openExisting(data.name,data.version);
  }catch{
    postMessage({saveId,fallback:true});
    return;
  }
  try{
    await PalmCore.commitProject(db,record,expected,false,false,assets);
    last={id:record.id,saveId,history:record.history};
    postMessage({saveId});
  }catch(error){
    postMessage({saveId,error:error.message||'Falha na gravação'});
  }finally{db.close()}
};
