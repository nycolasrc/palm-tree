import type { Point } from '../core/camera'
export interface Stroke {
  points: (Point | [number,number,number?])[]
  size?: number
}

// ─── Distance from point to segment ───
export function distPtSeg(px:number, py:number, x1:number, y1:number, x2:number, y2:number) {
  const A = x2-x1, B = y2-y1, lenSq = A*A+B*B;
  if (lenSq === 0) return Math.hypot(px-x1, py-y1);
  const t = Math.max(0, Math.min(1, ((px-x1)*A+(py-y1)*B)/lenSq));
  return Math.hypot(px-(x1+t*A), py-(y1+t*B));
}

// ─── Smart beautify: soft curves, minimal snapping ───
export function beautifyStroke(pts:Point[]) {
  if (pts.length < 2) return pts;
  const first = pts[0], last = pts[pts.length-1];
  const totalDist = Math.hypot(last.x-first.x, last.y-first.y);

  // 1. Straight line? (max deviation < threshold)
  let maxDev = 0;
  for (const p of pts) maxDev = Math.max(maxDev, distPtSeg(p.x, p.y, first.x, first.y, last.x, last.y));
  if (maxDev < Math.max(8, totalDist * 0.06) && totalDist > 8) {
    // Snap to nearest 45° only (horizontal, vertical, diagonal) — soft snap
    const angle = Math.atan2(last.y-first.y, last.x-first.x);
    const snapped = Math.round(angle / (Math.PI/4)) * (Math.PI/4);
    const angleDiff = Math.abs(((angle - snapped) + Math.PI) % (Math.PI*2) - Math.PI);
    const useAngle = angleDiff < 0.2 ? snapped : angle; // only snap if very close to 45° multiple
    return [first, { x: first.x + Math.cos(useAngle)*totalDist, y: first.y + Math.sin(useAngle)*totalDist }];
  }

  // 2. Closed shape? (start ≈ end)
  const isClosed = Math.hypot(first.x-last.x, first.y-last.y) < Math.max(20, totalDist*0.2);
  if (isClosed && pts.length > 10) {
    // Circle detection
    const circle = tryCircle(pts);
    if (circle) return circle;
    // Rectangle detection
    const rect = tryRect(pts);
    if (rect) return rect;
  }

  // 3. General curve: just smooth it (no aggressive angle snapping)
  return smoothStroke(pts);
}

// Smooth via moving-average (keeps the natural feel)
function smoothStroke(pts:Point[]) {
  if (pts.length <= 4) return pts;
  const out = [pts[0]];
  const W = 3; // window half-size
  for (let i = 1; i < pts.length-1; i++) {
    let sx = 0, sy = 0, cnt = 0;
    for (let j = Math.max(0,i-W); j <= Math.min(pts.length-1,i+W); j++) {
      sx += pts[j].x; sy += pts[j].y; cnt++;
    }
    out.push({ x: sx/cnt, y: sy/cnt });
  }
  out.push(pts[pts.length-1]);
  return out;
}

function tryCircle(pts:Point[]) {
  let cx=0, cy=0;
  for (const p of pts) { cx+=p.x; cy+=p.y; }
  cx/=pts.length; cy/=pts.length;
  const radii = pts.map(p => Math.hypot(p.x-cx, p.y-cy));
  const avgR = radii.reduce((a,b)=>a+b,0)/radii.length;
  const std = Math.sqrt(radii.reduce((a,b)=>a+(b-avgR)**2,0)/radii.length);
  if (std/avgR < 0.15 && avgR > 10) {
    const N = 80;
    return Array.from({length:N+1},(_,i)=>({ x:cx+Math.cos(i/N*Math.PI*2)*avgR, y:cy+Math.sin(i/N*Math.PI*2)*avgR }));
  }
  return null;
}

function tryRect(pts:Point[]) {
  let mnX=Infinity,mnY=Infinity,mxX=-Infinity,mxY=-Infinity;
  for (const p of pts) { mnX=Math.min(mnX,p.x);mnY=Math.min(mnY,p.y);mxX=Math.max(mxX,p.x);mxY=Math.max(mxY,p.y); }
  const bw=mxX-mnX, bh=mxY-mnY, th=Math.max(bw,bh)*0.15;
  let inside = pts.filter(p => Math.min(p.x-mnX,mxX-p.x,p.y-mnY,mxY-p.y) > th).length;
  if (inside/pts.length < 0.12) {
    return [{x:mnX,y:mnY},{x:mxX,y:mnY},{x:mxX,y:mxY},{x:mnX,y:mxY},{x:mnX,y:mnY}];
  }
  return null;
}

// ─── Normalize stroke points to {x,y} regardless of format ───
export function normPts(stroke:Stroke): Point[] {
  const raw = stroke.points;
  if (!raw) return [];
  return raw.map(p => Array.isArray(p) ? { x: p[0], y: p[1] } : p);
}

// ─── Stroke bounding box ───
export function strokeBBox(stroke:Stroke) {
  const pts = normPts(stroke);
  if (!pts || pts.length === 0) return null;
  let minX = pts[0].x, maxX = pts[0].x, minY = pts[0].y, maxY = pts[0].y;
  for (const p of pts) {
    if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
  }
  const pad = (stroke.size || 2) * 2;
  return { minX: minX-pad, minY: minY-pad, maxX: maxX+pad, maxY: maxY+pad };
}

// ─── Hit test point inside stroke ───
export function strokeHitsPoint(stroke:Stroke, wx:number, wy:number) {
  const bb = strokeBBox(stroke);
  if (!bb) return false;
  const thresh = Math.max((stroke.size || 4) * 2, 8);
  if (wx < bb.minX-thresh || wx > bb.maxX+thresh || wy < bb.minY-thresh || wy > bb.maxY+thresh) return false;
  const pts = normPts(stroke);
  for (let i = 0; i < pts.length - 1; i++) {
    if (distPtSeg(wx, wy, pts[i].x, pts[i].y, pts[i+1].x, pts[i+1].y) < thresh) return true;
  }
  if (pts.length === 1) return Math.hypot(wx - pts[0].x, wy - pts[0].y) < thresh;
  return false;
}

