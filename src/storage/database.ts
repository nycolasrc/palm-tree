import {assetKey, type StoredProject} from './assets'
import type { Project } from './versions'

type Operation<T> = (store: IDBObjectStore, done: (value:T)=>void, fail:(error:Error)=>void)=>void
export function transact<T>(db: IDBDatabase, mode: IDBTransactionMode, action: Operation<T>): Promise<T> {
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('session',mode)
    let result: T
    let reason: Error | undefined
    const fail=(error: Error)=>{ reason=error; tx.abort() }
    tx.oncomplete=()=>resolve(result)
    tx.onabort=()=>reject(reason || tx.error || new Error('Falha no armazenamento'))
    try { action(tx.objectStore('session'), value=>{ result=value }, fail) }
    catch (error) { fail(error instanceof Error ? error : new Error(String(error))) }
  })
}
export const projectKey = (id:string) => 'tree:'+id

// The launcher index is disposable. Never store document contents or history here.
export const summaryKey = (id:string) => 'summary:'+id
export function projectSummary({id,name,folder,updated,revision,trash}:Project) {
  return {id,name,folder,updated,revision,trash,summary:true}
}
export function writeSummary(store:IDBObjectStore,project:Project) {
  store.put(projectSummary(project),summaryKey(project.id))
}

// The revision check and update must happen inside the same transaction.
export function commitProject(db: IDBDatabase, project: StoredProject, expected: number, activate=false, remove=false, assets?: string[]) {
  return transact<Project>(db,'readwrite',(store,done,fail)=>{
    if (project.folder && !remove) {
      const dirs=store.get('folders')
      dirs.onsuccess=()=>{
        if (!dirs.result?.includes(project.folder)) fail(new Error('A pasta foi removida em outra aba. Reabra a biblioteca.'))
      }
    }
    const key=projectKey(project.id)
    const req=store.get(key)
    req.onsuccess=()=>{
      if ((req.result?.revision ?? 0) !== expected) {
        fail(new Error('Outra aba alterou esta Tree. Baixe o JSON antes de recarregar.'))
        return
      }
      // Images and their references must commit or roll back together.
      if (assets?.length && !remove) store.put(assets,assetKey(project.id))
      else if (req.result?.assetCount && (remove || !project.assetCount)) store.delete(assetKey(project.id))
      if (remove) {
        store.delete(key)
        store.delete(summaryKey(project.id))
      } else {
        store.put(project,key)
        writeSummary(store,project)
      }
      if (activate) store.put(project.id,'current')
      done(project)
    }
  })
}
