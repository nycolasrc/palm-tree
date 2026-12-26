export function parentOf(path:string) {
  return path.slice(0,Math.max(0,path.lastIndexOf('/')))
}

// Promote subtrees without merging unrelated folders with identical names.
export function promoteFolders(paths:string[],path:string) {
  const prefix=path+'/'
  const kept=new Set(paths.filter(f=>f!==path && !f.startsWith(prefix)))
  const mapping=new Map([[path,parentOf(path)]])
  for (const old of paths.filter(f=>f.startsWith(prefix)).sort()) {
    const target=[mapping.get(parentOf(old)),old.split('/').at(-1)].filter(Boolean).join('/')
    let unique=target
    for(let n=2;kept.has(unique);n++) unique=target+' ('+n+')'
    kept.add(unique)
    mapping.set(old,unique)
  }
  return {folders:[...kept].sort(),mapping}
}
