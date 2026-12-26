import type { Point, Rect } from './camera'

export type Side = 'top' | 'bottom' | 'left' | 'right'
export function port({x,y,w,h}: Rect, side: Side): Point {
  switch (side) {
    case 'top': return {x:x+w/2,y}
    case 'bottom': return {x:x+w/2,y:y+h}
    case 'left': return {x,y:y+h/2}
    case 'right': return {x:x+w,y:y+h/2}
  }
}

export function cubicPath(x1:number, y1:number, x2:number, y2:number, s1:Side, s2:Side) {
  const horiz = (s1 === 'right' || s1 === 'left') && (s2 === 'left' || s2 === 'right');
  const vert  = (s1 === 'top'   || s1 === 'bottom') && (s2 === 'top' || s2 === 'bottom');

  // Straight line when axis-aligned
  if (horiz && Math.abs(y1 - y2) < 1) return `M${x1},${y1} L${x2},${y2}`;
  if (vert  && Math.abs(x1 - x2) < 1) return `M${x1},${y1} L${x2},${y2}`;

  const dist = Math.max(40, Math.hypot(x2 - x1, y2 - y1) * 0.45);
  let cx1 = x1, cy1 = y1, cx2 = x2, cy2 = y2;

  if (s1 === 'right')  cx1 = x1 + dist;
  else if (s1 === 'left')   cx1 = x1 - dist;
  else if (s1 === 'bottom') cy1 = y1 + dist;
  else if (s1 === 'top')    cy1 = y1 - dist;

  if (s2 === 'left')   cx2 = x2 - dist;
  else if (s2 === 'right')  cx2 = x2 + dist;
  else if (s2 === 'top')    cy2 = y2 - dist;
  else if (s2 === 'bottom') cy2 = y2 + dist;

  return `M${x1},${y1} C${cx1},${cy1} ${cx2},${cy2} ${x2},${y2}`;
}

export function chooseSides(a: Rect,b: Rect): {fromSide:Side,toSide:Side} {
  const {w:aw,h:ah} = a;
  const {w:bw,h:bh} = b;

  const aCx = a.x + aw / 2, aCy = a.y + ah / 2;
  const bCx = b.x + bw / 2, bCy = b.y + bh / 2;
  const dx = bCx - aCx, dy = bCy - aCy;

  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { fromSide: 'right', toSide: 'left' }
      : { fromSide: 'left',  toSide: 'right' };
  } else {
    return dy >= 0
      ? { fromSide: 'bottom', toSide: 'top' }
      : { fromSide: 'top',    toSide: 'bottom' };
  }
}

