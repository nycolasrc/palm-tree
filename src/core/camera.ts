export interface Point { x: number; y: number }
export interface Rect extends Point { w: number; h: number }
export type View = [x: number, y: number, zoom: number]

export function project(x: number, y: number, [dx,dy,zoom]: View): Point {
  return {x:x*zoom+dx, y:y*zoom+dy}
}
export function unproject(x: number, y: number, [dx,dy,zoom]: View): Point {
  return {x:(x-dx)/zoom, y:(y-dy)/zoom}
}
export function snapToGrid(value: number, size: number, enabled: boolean) {
  return enabled ? Math.round(value/size)*size : value
}
