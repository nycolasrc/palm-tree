import type {Project, Snapshot} from './versions'

type ImageRecord = {src: string; originalSrc?: string}
type Drawing = {points: unknown[]}
type Tree = {bgImages?: ImageRecord[];pencilDrawings?: Drawing[]}
export type StoredProject = Project & {assetCount?: number}
export const assetKey = (id:string) => 'images:'+id

// Keep the public JSON self-contained, but reuse the encoded pixels during
// edits. Only the small image metadata needs serializing on each gesture.
const encoded = new WeakMap<ImageRecord,{meta:string;src:string;original?:string;json:string}>()
function encodeImage(img:ImageRecord) {
  const {src,originalSrc,...rest}=img
  const meta=JSON.stringify(rest)
  const cached=encoded.get(img)
  if (cached && cached.meta===meta && cached.src===src && cached.original===originalSrc) return cached.json
  const json=JSON.stringify(img)
  encoded.set(img,{meta,src,original:originalSrc,json})
  return json
}
// Finished arrays are immutable. Moving or resizing a stroke replaces them.
// Changing ink color, size or layer still invalidates the small metadata.
const drawings=new WeakMap<Drawing,{meta:string;points:unknown[];length:number;json:string}>()
function encodeDrawing(drawing:Drawing) {
  const {points,...rest}=drawing
  const meta=JSON.stringify(rest)
  const cached=drawings.get(drawing)
  if(cached && cached.meta===meta && cached.points===points && cached.length===points.length) return cached.json
  const json=JSON.stringify(drawing)
  drawings.set(drawing,{meta,points,length:points.length,json})
  return json
}

// Keep large immutable strings separate. Concatenation lets the JS engine
// share the pixels between undo entries until a flat JSON file is requested.
function parts(tree:Tree,image:(img:ImageRecord)=>string) {
  const {bgImages,pencilDrawings,...body}=tree
  if (!bgImages?.length && !pencilDrawings?.length) return [JSON.stringify(tree)]
  const json=JSON.stringify(body)
  const fields=json.length>2?[json.slice(1,-1)]:[]
  if(pencilDrawings) fields.push('"pencilDrawings":['+pencilDrawings.map(encodeDrawing).join(',')+']')
  const result=['{'+fields.join(',')]
  if(bgImages) {
    result.push((fields.length?',':'')+'"bgImages":[')
    bgImages.forEach((img,i)=>{if(i)result.push(',');result.push(image(img))})
    result.push(']')
  }
  result.push('}')
  return result
}
function assemble(chunks:string[]) {
  let data=''
  for(const chunk of chunks)data+=chunk
  return data
}
function serialize(tree:Tree,image:(img:ImageRecord)=>string) {
  return assemble(parts(tree,image))
}
export function serializeTree(tree:Tree) { return serialize(tree,encodeImage) }

interface Capture {chunks:string[];data:string}
export function captureDraft(tree:Tree,previous?:Capture):Capture {
  const chunks=parts(tree,encodeImage)
  if(previous && previous.chunks.length===chunks.length &&
      chunks.every((chunk,i)=>chunk===previous.chunks[i]))return previous
  return {chunks,data:assemble(chunks)}
}

// Each project owns one ordered image bank shared by all retained versions.
// The cache only follows live projects and successful database transactions.
const banks = new WeakMap<Project,string[]>()
const versions = new WeakMap<Snapshot,{data:string;tree:Tree}>()
function snapshotTree(version:Snapshot):Tree {
  const hit=versions.get(version)
  if (hit?.data===version.data) return hit.tree
  const tree=JSON.parse(version.data)
  versions.set(version,{data:version.data,tree})
  return tree
}
interface PackedBaseline {
  record?:StoredProject
  liveCount?:number
}
export function packDraft(project:Project, previous:Project, live:Tree, capture?:Capture, baseline?:PackedBaseline) {
  const assets:string[]=[]
  const ids=new Map<string,number>()
  function index(src:string) {
    let id=ids.get(src)
    if (id===undefined) {
      id=assets.length
      assets.push(src)
      ids.set(src,id)
    }
    return id
  }
  function compactImage(img:ImageRecord) {
    return JSON.stringify({
      ...img,src:index(img.src),
      originalSrc:typeof img.originalSrc==='string' ? index(img.originalSrc) : img.originalSrc
    })
  }
  const prior=banks.get(previous)
  if (!live.bgImages?.length && !project.history.some(v=>v.data.includes('"src":'))) {
    return {record:project,assets:[] as string[],reuse:false,liveCount:0}
  }
  // parts() keeps the entire non-image prefix in the first chunk. Avoid
  // serializing thousands of nodes and strokes again for the compact record.
  const data=capture && live.bgImages?.length && capture.chunks[1]?.endsWith('"bgImages":[')
    ? capture.chunks[0]+capture.chunks[1]+live.bgImages.map(compactImage).join(',')+']}'
    : capture && !live.bgImages?.length ? capture.data : serialize(live,compactImage)
  const liveCount=assets.length
  // History references are valid only with the exact same ordered live bank.
  // Historical assets may extend that bank, including cropped originals.
  if(prior && baseline?.record && baseline.liveCount===liveCount &&
      project.history===previous.history && assets.every((src,i)=>prior[i]===src)){
    return {record:{...project,data,history:baseline.record.history,assetCount:prior.length},
      assets:prior,reuse:true,liveCount}
  }
  const history=project.history.map(v=>{
    if (!v.data.includes('"src":')) return v
    // Preserve unreadable history verbatim for manual recovery.
    try { return {...v,data:serialize(snapshotTree(v),compactImage)} } catch { return v }
  })
  const reuse=prior?.length===assets.length && assets.every((s,i)=>s===prior[i])
  const record:StoredProject={...project,data,history,assetCount:assets.length}
  return {record,assets,reuse,liveCount}
}
export function retainBank(project:Project,assets:string[]) {
  if (assets.length) banks.set(project,assets)
}
export function unpackProject(record:StoredProject,assets:string[]): Project {
  const {assetCount,...project}=record
  if (!Array.isArray(assets) || assets.length!==assetCount) throw Error('Imagens da Tree indisponíveis')
  function expand(version:Snapshot) {
    if (!version.data.includes('"src":')) return
    const tree:Tree=JSON.parse(version.data)
    for(const img of tree.bgImages||[]) {
      for(const field of ['src','originalSrc'] as const) {
        const id=img[field]
        if(typeof id==='number') {
          if (typeof assets[id]!=='string') throw Error('Referência de imagem inválida')
          img[field]=assets[id]
        }
      }
    }
    version.data=serializeTree(tree)
  }
  expand(project)
  project.history=project.history.map(version=>{
    const copy={...version}
    try { expand(copy) } catch { return version }
    return copy
  })
  retainBank(project,assets)
  return project
}
