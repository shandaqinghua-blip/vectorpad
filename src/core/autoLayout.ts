import { canConnect, isConnector } from './connectors';
import { canSelect, updateObjects, visibleObjects } from './doc';
import type { Doc, Vec2 } from './types';

export function layoutDiagram(doc: Doc, ids: string[], direction: 'vertical' | 'horizontal'): Doc {
  const requested = new Set(ids);
  const nodes = visibleObjects(doc).filter(canConnect).filter((node) => !node.groupId && canSelect(doc, node.id)
    && (node.type !== 'rect' || node.variant !== 'swimlane') && (!requested.size || requested.has(node.id)));
  if (nodes.length < 2) return doc;

  const levels = new Map(nodes.map(({ id }) => [id, 0]));
  const edges = new Map<string, Set<string>>();
  const incoming = new Map(nodes.map(({ id }) => [id, 0]));
  for (const object of visibleObjects(doc)) {
    if (!isConnector(object)) continue;
    const a = object.binding.start.objectId, b = object.binding.end.objectId;
    if (!levels.has(a) || !levels.has(b)) continue;
    const next = edges.get(a) ?? new Set<string>();
    if (next.has(b)) continue;
    next.add(b); edges.set(a, next);
    incoming.set(b, incoming.get(b)! + 1);
  }

  // 正常流程由入口向下排。遇到返回线造成的环，按当前图元顺序选一个起点。
  const queue = nodes.filter(({ id }) => incoming.get(id) === 0).map(({ id }) => id);
  const visited = new Set<string>();
  let nextIndex = 0;
  for (const { id: seed } of nodes) {
    if (!visited.has(seed) && nextIndex === queue.length) queue.push(seed);
    while (nextIndex < queue.length) {
      const id = queue[nextIndex++];
      if (visited.has(id)) continue;
      visited.add(id);
      for (const to of edges.get(id) ?? []) {
        if (visited.has(to)) continue;
        levels.set(to, Math.max(levels.get(to)!, levels.get(id)! + 1));
        incoming.set(to, incoming.get(to)! - 1);
        if (incoming.get(to) === 0) queue.push(to);
      }
    }
  }
  const rows = new Map<number, typeof nodes>();
  for (const node of nodes) {
    const level = levels.get(node.id)!;
    const row = rows.get(level) ?? [];
    row.push(node); rows.set(level, row);
  }
  const output = new Map<string, Vec2>();
  const across = direction === 'vertical' ? doc.canvas.width : doc.canvas.height;
  const along = direction === 'vertical' ? doc.canvas.height : doc.canvas.width;
  const depth = Math.max(...rows.keys()) + 1;
  for (const [level, row] of rows) {
    for (const [index, node] of row.entries()) {
      const a = across * (index + 1) / (row.length + 1), b = along * (level + 1) / (depth + 1);
      const x = direction === 'vertical' ? a : b, y = direction === 'vertical' ? b : a;
      output.set(node.id, node.type === 'ellipse' ? { x, y } :
        { x: x - node.w * node.transform.scaleX / 2, y: y - node.h * node.transform.scaleY / 2 });
    }
  }
  const moved = nodes.map(({ id }) => id);
  const arrows = visibleObjects(doc).filter(isConnector).filter(({ binding }) =>
    output.has(binding.start.objectId) || output.has(binding.end.objectId)).map(({ id }) => id);
  return updateObjects(doc, [...moved, ...arrows], (object) => {
    if (isConnector(object) && object.binding.waypoints?.length) return { ...object, binding: { ...object.binding, waypoints: undefined } };
    const pos = output.get(object.id);
    return pos ? { ...object, transform: { ...object.transform, ...pos } } : object;
  });
}
