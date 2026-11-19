import type { Canvas, Doc, DrawObject, Vec2 } from './types';

export function makeId(): string {
  // crypto 比时间戳稳定，连续创建与粘贴不会竞争同一编号。
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), (byte) => (byte % 36).toString(36)).join('');
}

export function createDoc(name = '未命名画布', canvas: Canvas = { width: 1280, height: 720, background: '#FFFFFF' }): Doc {
  const now = new Date().toISOString();
  const layer = { id: makeId(), name: '图层 1', visible: true, locked: false, opacity: 1 };
  return { version: 1, id: makeId(), name, canvas, layers: [layer], objects: {}, zOrder: { [layer.id]: [] }, createdAt: now, updatedAt: now };
}

export function visibleObjects(doc: Doc): DrawObject[] {
  return doc.layers.flatMap((layer) => layer.visible
    ? doc.zOrder[layer.id].map((id) => doc.objects[id]).filter((object) => object.visible)
    : []);
}

export function canSelect(doc: Doc, id: string): boolean {
  const object = doc.objects[id];
  return !!object && object.visible && !object.locked && doc.layers.some((layer) =>
    layer.id === object.layerId && layer.visible && !layer.locked);
}

export function addObjects(doc: Doc, added: DrawObject[]): Doc {
  if (added.length === 0) return doc;
  const objects = { ...doc.objects };
  const zOrder = { ...doc.zOrder };
  for (const object of added) {
    if (!Object.hasOwn(zOrder, object.layerId) || Object.hasOwn(objects, object.id)) {
      throw new Error('图元必须有唯一编号，并放在有效图层上。');
    }
    objects[object.id] = object;
    zOrder[object.layerId] = [...zOrder[object.layerId], object.id];
  }
  return { ...doc, objects, zOrder };
}

export function updateObjects(doc: Doc, ids: string[], update: (object: DrawObject) => DrawObject): Doc {
  const objects = { ...doc.objects };
  let changed = false;
  for (const id of ids) {
    if (!canSelect(doc, id)) continue;
    const next = update(objects[id]);
    changed ||= next !== objects[id];
    objects[id] = next;
  }
  return changed ? { ...doc, objects } : doc;
}

export function deleteObjects(doc: Doc, ids: string[]): Doc {
  const removed = new Set(ids.filter((id) => canSelect(doc, id)));
  if (removed.size === 0) return doc;
  const objects = Object.fromEntries(Object.entries(doc.objects).filter(([id]) => !removed.has(id)));
  const zOrder = Object.fromEntries(Object.entries(doc.zOrder).map(([id, order]) => [id, order.filter((item) => !removed.has(item))]));
  return { ...doc, objects, zOrder };
}

export function cloneObjects(objects: DrawObject[], layerId: string, offset: Vec2): DrawObject[] {
  return objects.map((object) => ({
    ...structuredClone(object), id: makeId(), layerId, name: `${object.name.slice(0, 114)} 副本`, locked: false, visible: true,
    transform: { ...object.transform, x: object.transform.x + offset.x, y: object.transform.y + offset.y },
  }));
}

export function reorderObjects(doc: Doc, ids: string[], direction: 'front' | 'back'): Doc {
  const movable = new Set(ids.filter((id) => canSelect(doc, id)));
  if (movable.size === 0) return doc;
  const zOrder = Object.fromEntries(Object.entries(doc.zOrder).map(([layer, order]) => {
    const selected = order.filter((id) => movable.has(id));
    const rest = order.filter((id) => !movable.has(id));
    return [layer, direction === 'front' ? [...rest, ...selected] : [...selected, ...rest]];
  }));
  return { ...doc, zOrder };
}
