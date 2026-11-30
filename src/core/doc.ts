import type { Canvas, Doc, DrawObject, Vec2 } from './types';
import { PROJECT_VERSION } from './types';
import { expandGroups, groupMembers } from './groups';
import { isConnector } from './connectors';

export function makeId(): string {
  // crypto 比时间戳稳定，连续创建与粘贴不会竞争同一编号。
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), (byte) => (byte % 36).toString(36)).join('');
}

export function createDoc(name = '未命名画布', canvas: Canvas = { width: 1280, height: 720, background: '#FFFFFF' }): Doc {
  const now = new Date().toISOString();
  const layer = { id: makeId(), name: '图层 1', visible: true, locked: false, opacity: 1 };
  return { version: PROJECT_VERSION, id: makeId(), name, canvas, layers: [layer], objects: {}, zOrder: { [layer.id]: [] }, createdAt: now, updatedAt: now };
}

export function visibleObjects(doc: Doc): DrawObject[] {
  return doc.layers.flatMap((layer) => layer.visible
    ? doc.zOrder[layer.id].map((id) => doc.objects[id]).filter((object) => object.visible)
    : []);
}

function objectEditable(doc: Doc, id: string): boolean {
  const object = doc.objects[id];
  return !!object && object.visible && !object.locked && doc.layers.some((layer) =>
    layer.id === object.layerId && layer.visible && !layer.locked);
}

export function canSelect(doc: Doc, id: string): boolean {
  if (!objectEditable(doc, id)) return false;
  const groupId = doc.objects[id].groupId;
  return !groupId || groupMembers(doc, groupId).every((member) => objectEditable(doc, member));
}

export function canGroup(doc: Doc, ids: string[]): boolean {
  const selected = expandGroups(doc, ids);
  const first = doc.objects[selected[0]];
  return selected.length > 1 && !!first && selected.every((id) => canSelect(doc, id)
    && doc.objects[id].layerId === first.layerId && !isConnector(doc.objects[id]))
    && (!first.groupId || selected.some((id) => doc.objects[id].groupId !== first.groupId));
}

export function groupObjects(doc: Doc, ids: string[]): Doc {
  if (!canGroup(doc, ids)) return doc;
  const groupId = makeId();
  return updateObjects(doc, expandGroups(doc, ids), (object) => ({ ...object, groupId }));
}

export function ungroupObjects(doc: Doc, ids: string[]): Doc {
  return updateObjects(doc, expandGroups(doc, ids), (object) => {
    if (!object.groupId) return object;
    const { groupId: _groupId, ...member } = object;
    return member;
  });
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
  return removeObjectSet(doc, new Set(expandGroups(doc, ids).filter((id) => canSelect(doc, id))));
}

export function removeObjectSet(doc: Doc, removed: Set<string>): Doc {
  if (removed.size === 0) return doc;
  const affected = new Set(removed);
  for (const object of Object.values(doc.objects)) {
    if (isConnector(object) && (removed.has(object.binding.start.objectId) || removed.has(object.binding.end.objectId))) affected.add(object.id);
  }
  const objects = Object.fromEntries(Object.entries(doc.objects).filter(([id]) => !affected.has(id)));
  const zOrder = Object.fromEntries(Object.entries(doc.zOrder).map(([id, order]) => [id, order.filter((item) => !affected.has(item))]));
  return { ...doc, objects, zOrder };
}

export function cloneObjects(objects: DrawObject[], layerId: string, offset: Vec2, suffix = true): DrawObject[] {
  const ids = new Map(objects.map((object) => [object.id, makeId()]));
  const groupIds = new Map<string, string>();
  const counts = new Map<string, number>();
  for (const { groupId } of objects) {
    if (groupId) counts.set(groupId, (counts.get(groupId) ?? 0) + 1);
  }
  for (const [groupId, count] of counts) if (count > 1) groupIds.set(groupId, makeId());

  return objects.map((object) => {
    const clone: DrawObject = { ...structuredClone(object), id: ids.get(object.id)!, layerId, name: suffix ? `${object.name.slice(0, 114)} 副本` : object.name, locked: false, visible: true,
      transform: { ...object.transform, x: object.transform.x + offset.x, y: object.transform.y + offset.y } };
    if (object.groupId && groupIds.has(object.groupId)) clone.groupId = groupIds.get(object.groupId)!;
    else delete clone.groupId;
    if (isConnector(clone)) {
      const { start, end } = clone.binding;
      const startId = ids.get(start.objectId), endId = ids.get(end.objectId);
      if (startId && endId) clone.binding = { ...clone.binding, start: { ...start, objectId: startId }, end: { ...end, objectId: endId },
        waypoints: clone.binding.waypoints?.map(({ x, y }) => ({ x: x + offset.x, y: y + offset.y })) };
      else {
        const { binding: _binding, ...arrow } = clone;
        return { ...arrow, name: suffix ? '箭头 副本' : object.name };
      }
    }
    return clone;
  });
}

export function reorderObjects(doc: Doc, ids: string[], direction: 'front' | 'back'): Doc {
  const movable = new Set(expandGroups(doc, ids).filter((id) => canSelect(doc, id)));
  if (movable.size === 0) return doc;
  const zOrder = Object.fromEntries(Object.entries(doc.zOrder).map(([layer, order]) => {
    const selected = order.filter((id) => movable.has(id));
    const rest = order.filter((id) => !movable.has(id));
    return [layer, direction === 'front' ? [...rest, ...selected] : [...selected, ...rest]];
  }));
  return { ...doc, zOrder };
}
