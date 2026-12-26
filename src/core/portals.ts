import type { Project } from '../storage/versions'

type Cards = Record<string,{portal?: string}>
export function incomingTrees(projects: Project[], id: string) {
  return projects.filter(p => {
    if (p.trash || p.id === id || typeof p.data !== 'string' || !p.data.includes('"portal"')) return false
    // One damaged local record must not block Links in healthy Trees.
    try {
      const cards: Cards = JSON.parse(p.data).nodes
      return Object.values(cards).some(card => card?.portal === id)
    } catch { return false }
  })
}

// Restore cycles and older revisions using the same complete ID map.
export function reconnectCopies(ids: string[], copies: Project[]) {
  const map = new Map(ids.map((id,i)=>[id,copies[i].id]))
  if (map.size !== copies.length || ids.some(id=>typeof id !== 'string' || !id))
    throw new Error('Identificadores inválidos no backup')
  for (const p of copies) {
    for (const version of [p,...p.history]) {
      if (!version.data.includes('"portal"')) continue
      const state: {nodes: Cards} = JSON.parse(version.data)
      for (const card of Object.values(state.nodes)) {
        if (card.portal) card.portal = map.get(card.portal) ?? card.portal
      }
      version.data = JSON.stringify(state)
    }
  }
}
