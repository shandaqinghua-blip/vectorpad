import { pointBounds } from './geometry';
import type { Contour, PathNode, Transform, Vec2 } from './types';

export const MAX_PATH_NODES = 3000;

export function pathBounds(contours: Contour[]) {
  const points = contours.flatMap(({ nodes }) => nodes.flatMap(({ x, y, incoming, outgoing }) =>
    [x, y, ...(incoming ? [incoming.x, incoming.y] : []), ...(outgoing ? [outgoing.x, outgoing.y] : [])]));
  return pointBounds(points.length ? points : [0, 0]);
}

export function transformPoint(point: Vec2, transform: Transform, pivot: Vec2 = { x: 0, y: 0 }): Vec2 {
  const angle = transform.rotation * Math.PI / 180;
  const dx = (point.x - pivot.x) * transform.scaleX, dy = (point.y - pivot.y) * transform.scaleY;
  return {
    x: transform.x + pivot.x * transform.scaleX + dx * Math.cos(angle) - dy * Math.sin(angle),
    y: transform.y + pivot.y * transform.scaleY + dx * Math.sin(angle) + dy * Math.cos(angle),
  };
}

export function toPathLocal(point: Vec2, transform: Transform): Vec2 {
  const angle = -transform.rotation * Math.PI / 180;
  const dx = point.x - transform.x, dy = point.y - transform.y;
  return { x: (dx * Math.cos(angle) - dy * Math.sin(angle)) / transform.scaleX,
    y: (dx * Math.sin(angle) + dy * Math.cos(angle)) / transform.scaleY };
}

export type PathWriter = {
  moveTo: (x: number, y: number) => void;
  lineTo: (x: number, y: number) => void;
  bezierCurveTo: (x1: number, y1: number, x2: number, y2: number, x: number, y: number) => void;
  closePath: () => void;
};

export function tracePath(writer: PathWriter, contours: Contour[]) {
  function segment(from: PathNode, to: PathNode) {
    if (from.outgoing || to.incoming) {
      const a = from.outgoing ?? from, b = to.incoming ?? to;
      writer.bezierCurveTo(a.x, a.y, b.x, b.y, to.x, to.y);
    } else writer.lineTo(to.x, to.y);
  }
  for (const { nodes, closed } of contours) {
    if (!nodes.length) continue;
    writer.moveTo(nodes[0].x, nodes[0].y);
    for (let index = 1; index < nodes.length; index++) segment(nodes[index - 1], nodes[index]);
    if (closed) { segment(nodes.at(-1)!, nodes[0]); writer.closePath(); }
  }
}

export function pathData(contours: Contour[], format: (value: number) => string = String): string {
  const commands: string[] = [];
  const add = (name: string) => (...values: number[]) => { commands.push(name + values.map(format).join(' ')); };
  tracePath({ moveTo: add('M'), lineTo: add('L'), bezierCurveTo: add('C'), closePath: add('Z') }, contours);
  return commands.join(' ');
}

export function labelPosition(points: number[]): Vec2 {
  const lengths: number[] = [];
  let total = 0;
  for (let i = 2; i < points.length; i += 2) {
    const length = Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]);
    lengths.push(length);
    total += length;
  }
  let left = total / 2;
  for (const [index, length] of lengths.entries()) {
    if (length > 0 && left <= length) {
      const i = index * 2, t = left / length;
      return { x: points[i] + (points[i + 2] - points[i]) * t, y: points[i + 1] + (points[i + 3] - points[i + 1]) * t };
    }
    left -= length;
  }
  return { x: points[0], y: points[1] };
}

export function shapeOutline(variant: 'diamond' | 'parallelogram', w: number, h: number): number[] {
  return variant === 'diamond' ? [w / 2, 0, w, h / 2, w / 2, h, 0, h / 2] :
    [w * 0.2, 0, w, 0, w * 0.8, h, 0, h];
}
