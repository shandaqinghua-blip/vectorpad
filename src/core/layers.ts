import { canSelect, makeId } from './doc';
import type { Doc, Layer } from './types';

export function editableLayer(doc: Doc, id: string) {
  return doc.layers.some((layer) => layer.id === id && layer.visible && !layer.locked);
}

export function activeLayerFor(doc: Doc, preferred?: string): string {
  if (preferred && doc.layers.some((layer) => layer.id === preferred)) return preferred;
  // 删除或打开文档时优先使用最上方可编辑的图层，保持每次落笔的归属明确。
  return doc.layers.findLast((layer) => layer.visible && !layer.locked)?.id ?? doc.layers.at(-1)!.id;
}

export function makeLayer(doc: Doc): Layer {
  const names = new Set(doc.layers.map((layer) => layer.name));
  let number = 1;
  while (names.has(`图层 ${number}`)) number++;
  return { id: makeId(), name: `图层 ${number}`, visible: true, locked: false, opacity: 1 };
}

export function addLayer(doc: Doc, layer: Layer): Doc {
  if (Object.hasOwn(doc.zOrder, layer.id)) return doc;
  return { ...doc, layers: [...doc.layers, layer], zOrder: { ...doc.zOrder, [layer.id]: [] } };
}

export function updateLayer(doc: Doc, id: string, patch: Partial<Omit<Layer, 'id'>>): Doc {
  const layer = doc.layers.find((item) => item.id === id);
  if (!layer) return doc;
  const name = patch.name?.trim().slice(0, 120) || layer.name;
  const value = patch.opacity ?? layer.opacity;
  const opacity = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : layer.opacity;
  const visible = patch.visible ?? layer.visible;
  const locked = patch.locked ?? layer.locked;
  if (name === layer.name && opacity === layer.opacity && visible === layer.visible && locked === layer.locked) return doc;
  return { ...doc, layers: doc.layers.map((item) => item === layer ? { id, name, opacity, visible, locked } : item) };
}

export function shiftLayer(doc: Doc, id: string, offset: -1 | 1): Doc {
  const from = doc.layers.findIndex((layer) => layer.id === id);
  const to = from + offset;
  if (from < 0 || to < 0 || to >= doc.layers.length) return doc;
  const layers = [...doc.layers];
  [layers[from], layers[to]] = [layers[to], layers[from]];
  return { ...doc, layers };
}

export function removeLayer(doc: Doc, id: string): Doc {
  const layer = doc.layers.find((item) => item.id === id);
  if (!layer || layer.locked || doc.layers.length === 1) return doc;
  const objects = { ...doc.objects };
  const zOrder = { ...doc.zOrder };
  // 图层、图元和绘制顺序在同一个文档快照里更新，撤销能一次还原三者。
  for (const objectId of zOrder[id]) delete objects[objectId];
  delete zOrder[id];
  return { ...doc, layers: doc.layers.filter((item) => item !== layer), objects, zOrder };
}

export function moveToLayer(doc: Doc, ids: string[], destination: string): Doc {
  if (!editableLayer(doc, destination)) return doc;
  const selected = new Set(ids);
  const moved = doc.layers.flatMap(({ id }) => id === destination ? [] : doc.zOrder[id].filter((objectId) =>
    selected.has(objectId) && canSelect(doc, objectId)));
  if (moved.length === 0) return doc;
  const objects = { ...doc.objects };
  const cleared = new Set(moved);
  const zOrder = Object.fromEntries(Object.entries(doc.zOrder).map(([id, order]) => [id, order.filter((objectId) => !cleared.has(objectId))]));
  for (const id of moved) objects[id] = { ...objects[id], layerId: destination };
  zOrder[destination] = [...zOrder[destination], ...moved];
  return { ...doc, objects, zOrder };
}
