import type { View } from '../core/camera'

export interface Grid {
  mode: 'dots' | 'lines' | 'squares' | 'none'
  gridSize: number
  snapEnabled: boolean
}
export interface Snapshot {
  name: string
  data: string
  view: View | null
  grid: Grid
  updated: number
  captured?: number
  reason?: string
}
export interface Project extends Snapshot {
  id: string
  folder: string
  revision: number
  history: Snapshot[]
  created: number
  star: boolean
  trash: boolean
  tag: string
}

export const historyLimit = 10
export function snapshotOf({name,data,grid,view,updated}: Snapshot): Snapshot {
  return {name,data,grid,view,updated}
}
export function remember(project: Project, force=false, now=Date.now()): Snapshot[] {
  const last = project.history[0]
  if (!force && last && (last.data === project.data ||
      (last.captured !== undefined && now-last.captured < 300000))) return project.history
  return [{...snapshotOf(project),captured:now},...project.history].slice(0,historyLimit)
}
