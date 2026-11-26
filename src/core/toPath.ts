import { pointBounds } from './geometry';
import { shapeOutline, transformPoint } from './paths';
import type { Contour, DrawObject, PathNode, PathObject, Vec2 } from './types';

const kappa = 0.5522847498;

export function ellipseContour(rx: number, ry: number): Contour {
  const dx = rx * kappa, dy = ry * kappa;
  return { closed: true, nodes: [
    { x: rx, y: 0, incoming: { x: rx, y: -dy }, outgoing: { x: rx, y: dy } },
    { x: 0, y: ry, incoming: { x: dx, y: ry }, outgoing: { x: -dx, y: ry } },
    { x: -rx, y: 0, incoming: { x: -rx, y: dy }, outgoing: { x: -rx, y: -dy } },
    { x: 0, y: -ry, incoming: { x: -dx, y: -ry }, outgoing: { x: dx, y: -ry } },
  ] };
}

export function lineContour(points: number[], closed: boolean): Contour {
  const nodes: PathNode[] = [];
  for (let i = 0; i < points.length; i += 2) nodes.push({ x: points[i], y: points[i + 1] });
  return { closed, nodes };
}

export function roundedRectangle(w: number, h: number, radiusX: number, radiusY = radiusX): Contour {
  const x = Math.min(w / 2, radiusX), y = Math.min(h / 2, radiusY);
  if (x <= 0 || y <= 0) return lineContour([0, 0, w, 0, w, h, 0, h], true);
  const dx = x * kappa, dy = y * kappa;
  return { closed: true, nodes: [
    { x, y: 0, incoming: { x: x - dx, y: 0 } },
    { x: w - x, y: 0, outgoing: { x: w - x + dx, y: 0 } },
    { x: w, y, incoming: { x: w, y: y - dy } },
    { x: w, y: h - y, outgoing: { x: w, y: h - y + dy } },
    { x: w - x, y: h, incoming: { x: w - x + dx, y: h } },
    { x, y: h, outgoing: { x: x - dx, y: h } },
    { x: 0, y: h - y, incoming: { x: 0, y: h - y + dy } },
    { x: 0, y, outgoing: { x: 0, y: y - dy } },
  ] };
}

export function convertToPath(object: DrawObject): PathObject | undefined {
  if (object.type === 'path') return object;
  let contour: Contour;
  let pivot: Vec2;
  let decoration: Contour | undefined;
  switch (object.type) {
    case 'ellipse':
      contour = ellipseContour(object.rx, object.ry);
      pivot = { x: 0, y: 0 };
      break;
    case 'rect': {
      const { w, h, variant } = object;
      const radius = variant === 'terminator' ? Math.min(w, h) / 2 : object.cornerRadius;
      contour = variant === 'diamond' || variant === 'parallelogram' ?
        lineContour(shapeOutline(variant, w, h), true) : roundedRectangle(w, h, radius);
      if (variant === 'swimlane') decoration = lineContour([0, Math.min(36, h / 3), w, Math.min(36, h / 3)], false);
      pivot = { x: w / 2, y: h / 2 };
      break;
    }
    case 'line': case 'freehand': {
      contour = lineContour(object.points, false);
      const box = pointBounds(object.points);
      pivot = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      break;
    }
    default: return undefined;
  }
  const { id, name, layerId, style, visible, locked, groupId } = object;
  const origin = transformPoint({ x: 0, y: 0 }, object.transform, pivot);
  return { id, name, layerId, style, visible, locked, groupId, type: 'path',
    transform: { ...object.transform, ...origin }, contours: decoration ? [contour, decoration] : [contour] };
}
