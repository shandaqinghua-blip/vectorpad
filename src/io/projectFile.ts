import { anchorSides, canConnect, isConnector } from '../core/connectors';
import { PROJECT_VERSION } from '../core/types';
import type { AnchorSide, Doc } from '../core/types';

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown, max = 120): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const number = (value: unknown, min: number, max: number): value is number => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const scale = (value: unknown) => typeof value === 'number' && number(Math.abs(value), 0.00001, 1e6);
const bool = (value: unknown): value is boolean => typeof value === 'boolean';
const hex = (value: unknown) => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
const color = (value: unknown) => value === null || hex(value);
const id = (value: unknown): value is string => typeof value === 'string' && /^[a-z\d_-]{1,64}$/i.test(value) && !['__proto__', 'constructor', 'prototype'].includes(value);
const stamp = (value: unknown) => typeof value === 'string' && value.length <= 40 && Number.isFinite(Date.parse(value));

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function validObject(value: unknown) {
  if (!isRecord(value)) return false;
  const { name, layerId, transform, style, visible, locked } = value;
  if (!text(name) || !id(layerId) || !bool(visible) || !bool(locked) || !id(value.id)) return false;
  if (!isRecord(transform) || !number(transform.x, -1e8, 1e8) || !number(transform.y, -1e8, 1e8)
    || !number(transform.rotation, -36000, 36000) || !scale(transform.scaleX) || !scale(transform.scaleY)) return false;
  if (!isRecord(style) || !color(style.stroke) || !color(style.fill) || !number(style.strokeWidth, 0, 20) || !number(style.opacity, 0, 1)
    || (style.dash !== null && !(Array.isArray(style.dash) && style.dash.length <= 12 && style.dash.every((item) => number(item, 0, 1000))))) return false;

  switch (value.type) {
    case 'rect': return number(value.w, 0.01, 1e7) && number(value.h, 0.01, 1e7) && number(value.cornerRadius, 0, 1e7);
    case 'ellipse': return number(value.rx, 0.01, 1e7) && number(value.ry, 0.01, 1e7);
    case 'text': return typeof value.text === 'string' && value.text.length <= 4000 && text(value.fontFamily)
      && number(value.fontSize, 6, 200) && typeof value.fontWeight === 'number' && [400, 600, 700].includes(value.fontWeight)
      && typeof value.align === 'string' && ['left', 'center', 'right'].includes(value.align) && number(value.lineHeight, 1, 2);
    case 'line': case 'arrow': case 'freehand': {
      const { points } = value;
      if (!Array.isArray(points) || points.length < 4 || points.length > 4000 || points.length % 2 || !points.every((item) => number(item, -1e8, 1e8))) return false;
      if (value.type === 'arrow') return number(value.headSize, 0.01, 1000);
      return value.type === 'line' || number(value.tension, 0, 1);
    }
    default: return false;
  }
}

export function parseProject(source: string): Doc {
  let value: unknown;
  try { value = JSON.parse(source); } catch { throw new Error('文件不是有效的 JSON。'); }
  check(isRecord(value), '文件缺少画布数据。');
  check(value.version === 1 || value.version === PROJECT_VERSION, '不支持此文件版本，当前可打开版本 1 和 2。');
  check(id(value.id) && text(value.name) && stamp(value.createdAt) && stamp(value.updatedAt), '缺少有效的项目名称、编号或日期。');
  const { canvas, layers, objects, zOrder } = value;
  check(isRecord(canvas) && number(canvas.width, 200, 4000) && number(canvas.height, 200, 4000)
    && (hex(canvas.background) || canvas.background === 'transparent'), '画布尺寸或背景无效。');
  check(Array.isArray(layers) && layers.length > 0 && isRecord(objects) && isRecord(zOrder), '文件缺少图层或图元信息。');
  const layerIds = new Set<string>();
  const visited = new Set<string>();
  for (const layer of layers) {
    check(isRecord(layer) && id(layer.id) && text(layer.name) && bool(layer.visible) && bool(layer.locked) && number(layer.opacity, 0, 1), '有图层信息不完整。');
    check(!layerIds.has(layer.id), '有重复的图层编号。');
    layerIds.add(layer.id);
    const order = zOrder[layer.id];
    check(Array.isArray(order), `图层「${layer.name}」缺少图元顺序。`);
    for (const key of order) {
      check(id(key) && Object.hasOwn(objects, key) && !visited.has(key), '图层顺序包含缺失或重复的图元。');
      const object = objects[key];
      check(isRecord(object) && object.id === key && object.layerId === layer.id && validObject(object), `图元 ${key} 的数据或图层归属无效。`);
      visited.add(key);
    }
  }
  check(visited.size === Object.keys(objects).length && layerIds.size === Object.keys(zOrder).length, '存在未归属的图元或图层顺序。');
  if (value.version === 1) return migrateVersionOne(value, objects);
  const doc = value as Doc;
  validateRelationships(doc);
  return doc;
}

function migrateVersionOne(value: Record<string, unknown>, objects: Record<string, unknown>): Doc {
  // 旧版只包含普通图元，升级时保留原数据并清除新版保留的关联字段。
  const migratedObjects = Object.fromEntries(Object.entries(objects).map(([key, object]) => {
    const { groupId: _groupId, binding: _binding, ...original } = object as Record<string, unknown>;
    return [key, original];
  }));
  return { ...value, version: PROJECT_VERSION, objects: migratedObjects } as Doc;
}

function validateRelationships(doc: Doc) {
  const groups = new Map<string, { layerId: string; size: number }>();
  for (const object of Object.values(doc.objects)) {
    if (object.groupId !== undefined) {
      check(id(object.groupId) && !isConnector(object), `图元 ${object.id} 的编组无效。`);
      const group = groups.get(object.groupId);
      check(!group || group.layerId === object.layerId, '编组成员必须处于同一图层。');
      if (group) group.size++;
      else groups.set(object.groupId, { layerId: object.layerId, size: 1 });
    }
    const { binding } = object as unknown as { binding?: unknown };
    if (binding === undefined) continue;
    check(object.type === 'arrow' && isRecord(binding), `图元 ${object.id} 的连接关系无效。`);
    check(binding.route === undefined || binding.route === 'straight' || binding.route === 'orthogonal', `连接线 ${object.id} 的走线方式无效。`);
    const { start, end } = binding;
    check(isRecord(start) && isRecord(end) && start.objectId !== end.objectId, `连接线 ${object.id} 需要两个不同的节点。`);
    for (const anchor of [start, end]) {
      check(id(anchor.objectId) && Object.hasOwn(doc.objects, anchor.objectId) && canConnect(doc.objects[anchor.objectId])
        && anchorSides.includes(anchor.side as AnchorSide), `连接线 ${object.id} 的端点无效。`);
    }
  }
  check([...groups.values()].every((group) => group.size >= 2), '编组需要至少两个成员。');
}

export function serializeProject(doc: Doc): string {
  return `${JSON.stringify(doc, null, 2)}\n`;
}

export function download(blob: Blob, name: string) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = name.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_');
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
