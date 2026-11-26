import type { AnchorSide, ArrowObject, ConnectorBinding, ConnectorEnd, Doc, DrawObject, ObjectStyle, Vec2 } from './types';
import { pointBounds } from './geometry';
import type { Box } from './geometry';
import { transformPoint, shapeOutline } from './paths';
import { orthogonalRoute } from './orthogonalRouting';
import type { Port } from './orthogonalRouting';

export const anchorSides: AnchorSide[] = ['right', 'bottom', 'left', 'top'];
type Node = Extract<DrawObject, { type: 'rect' | 'ellipse' }>;
type ConnectedArrow = ArrowObject & { binding: ConnectorBinding };

export function canConnect(object: DrawObject | undefined): object is Node {
  return object?.type === 'rect' || object?.type === 'ellipse';
}

export function isConnector(object: DrawObject): object is ConnectedArrow {
  return object.type === 'arrow' && object.binding !== undefined;
}

export function arrowHeadSize({ points, headSize }: Pick<ArrowObject, 'points' | 'headSize'>): number {
  const last = points.length;
  return Math.min(headSize, Math.hypot(points[last - 2] - points[last - 4], points[last - 1] - points[last - 3]));
}

function dimensions(object: Node) {
  const { x, y, rotation, scaleX, scaleY } = object.transform;
  const halfX = (object.type === 'rect' ? object.w / 2 : object.rx) * scaleX;
  const halfY = (object.type === 'rect' ? object.h / 2 : object.ry) * scaleY;
  const center = object.type === 'rect' ? { x: x + halfX, y: y + halfY } : { x, y };
  const radians = rotation * Math.PI / 180;
  return { halfX, halfY, center, cos: Math.cos(radians), sin: Math.sin(radians) };
}

export function anchorPoint(object: Node, side: AnchorSide): Vec2 {
  const { halfX, halfY, center, cos, sin } = dimensions(object);
  const sideInset = object.type === 'rect' && object.variant === 'parallelogram' ? 0.8 : 1;
  const dx = side === 'left' ? -halfX * sideInset : side === 'right' ? halfX * sideInset : 0;
  const dy = side === 'top' ? -halfY : side === 'bottom' ? halfY : 0;
  return { x: center.x + dx * cos - dy * sin, y: center.y + dx * sin + dy * cos };
}

export function nearestAnchor(objects: Node[], point: Vec2, tolerance: number): ConnectorEnd | undefined {
  let nearest: ConnectorEnd | undefined;
  let minDistance = tolerance;
  // 入参按画布上层到下层传入。框内优先选顶层图元，框外仍能吸附附近端点。
  for (const object of objects) {
    const { halfX, halfY, center, cos, sin } = dimensions(object);
    const dx = point.x - center.x, dy = point.y - center.y;
    const x = (dx * cos + dy * sin) / halfX, y = (dy * cos - dx * sin) / halfY;
    const inside = object.type === 'ellipse' ? x * x + y * y <= 1 :
      object.variant === 'diamond' ? Math.abs(x) + Math.abs(y) <= 1 :
        object.variant === 'parallelogram' ? Math.abs(y) <= 1 && Math.abs(x + y * 0.2) <= 0.8 :
          Math.abs(x) <= 1 && Math.abs(y) <= 1;
    if (inside) minDistance = Infinity;
    for (const side of anchorSides) {
      const anchor = anchorPoint(object, side);
      const distance = Math.hypot(point.x - anchor.x, point.y - anchor.y);
      if (distance <= minDistance) { nearest = { objectId: object.id, side }; minDistance = distance; }
    }
    if (inside) break;
  }
  return nearest;
}

export function endpointOf(objects: Doc['objects'], end: ConnectorEnd): Vec2 | undefined {
  const object = objects[end.objectId];
  return canConnect(object) ? anchorPoint(object, end.side) : undefined;
}

function connectorPort(node: Node, side: AnchorSide): Port {
  const { center, cos, sin, halfX, halfY } = dimensions(node);
  const point = anchorPoint(node, side);
  const dx = point.x - center.x, dy = point.y - center.y;
  const outward = Math.abs(dx) >= Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
  const x = Math.abs(halfX * cos), y = Math.abs(halfY * sin);
  const crossX = Math.abs(halfX * sin), crossY = Math.abs(halfY * cos);
  const width = node.type === 'ellipse' ? Math.hypot(x, y) : x + y;
  const height = node.type === 'ellipse' ? Math.hypot(crossX, crossY) : crossX + crossY;
  return { point, outward, bounds: { x: center.x - width, y: center.y - height, width: width * 2, height: height * 2 } };
}

export function routingObstacles(objects: Doc['objects'], layers?: Doc['layers']) {
  const hidden = new Set(layers?.filter((layer) => !layer.visible || layer.opacity === 0).map((layer) => layer.id));
  const result = new Map<string, Box>();
  for (const object of Object.values(objects)) {
    if (!canConnect(object) || !object.visible || !object.style.opacity || hidden.has(object.layerId)) continue;
    // 泳道是包住步骤的容器，连线需要能穿过它的边界。
    if (object.type === 'rect' && object.variant === 'swimlane') continue;
    if (object.type === 'rect' && (object.variant === 'diamond' || object.variant === 'parallelogram')) {
      const outline = shapeOutline(object.variant, object.w, object.h);
      const points = outline.flatMap((x, index) => {
        if (index % 2) return [];
        const p = transformPoint({ x, y: outline[index + 1] }, object.transform, { x: object.w / 2, y: object.h / 2 });
        return [p.x, p.y];
      });
      result.set(object.id, pointBounds(points));
    } else result.set(object.id, connectorPort(object, 'right').bounds);
  }
  return result;
}

export function connectorPath(objects: Doc['objects'], binding: ConnectorBinding, obstacles?: Map<string, Box>): Vec2[] {
  const start = objects[binding.start.objectId], end = objects[binding.end.objectId];
  if (!canConnect(start) || !canConnect(end)) return [];
  if (binding.route === 'orthogonal') {
    const boxes = [...(obstacles ?? routingObstacles(objects))].filter(([id]) => id !== start.id && id !== end.id).map(([, box]) => box);
    return orthogonalRoute(connectorPort(start, binding.start.side), connectorPort(end, binding.end.side), boxes, binding.waypoints);
  }
  return [anchorPoint(start, binding.start.side), anchorPoint(end, binding.end.side)];
}

export function resolveConnector(arrow: ConnectedArrow, objects: Doc['objects'], obstacles?: Map<string, Box>): ConnectedArrow {
  const path = connectorPath(objects, arrow.binding, obstacles);
  if (path.length < 2) return arrow;
  const start = path[0];
  return { ...arrow, transform: { ...start, rotation: 0, scaleX: 1, scaleY: 1 },
    points: path.flatMap((point) => [point.x - start.x, point.y - start.y]) };
}

export function makeConnector(objects: Doc['objects'], binding: ConnectorBinding, layerId: string, id: string, style: ObjectStyle): ConnectedArrow {
  return resolveConnector({ id, name: '连接线', type: 'arrow', binding, layerId, visible: true, locked: false,
    style: { ...style, stroke: style.stroke ?? style.fill ?? '#2563EB', fill: null }, headSize: 12, points: [0, 0, 0, 0],
    transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 } }, objects);
}

export function detachConnector(arrow: ConnectedArrow, objects: Doc['objects']): ArrowObject {
  const { binding: _binding, ...detached } = resolveConnector(arrow, objects);
  return { ...detached, name: '箭头' };
}
