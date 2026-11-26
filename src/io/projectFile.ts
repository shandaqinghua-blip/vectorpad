import { anchorSides, canConnect, isConnector } from '../core/connectors';
import { PROJECT_VERSION } from '../core/types';
import { MAX_PAGES } from '../core/pages';
import { MAX_PATH_NODES } from '../core/paths';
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

const coordinate = (value: unknown) => number(value, -1e8, 1e8);
const point = (value: unknown) => isRecord(value) && coordinate(value.x) && coordinate(value.y);
const optionalPoint = (value: unknown) => value === undefined || point(value);
export const MAX_PROJECT_BYTES = 32 * 1024 * 1024;
export const MAX_IMAGE_DATA = 3 * 1024 * 1024;
export const imageData = (value: unknown): value is string => typeof value === 'string' && value.length <= MAX_IMAGE_DATA
  && /^data:image\/(png|jpeg|webp);base64,[a-z\d+/]+={0,2}$/i.test(value);

function validObject(value: unknown) {
  if (!isRecord(value)) return false;
  const { name, layerId, transform, style, visible, locked } = value;
  if (!text(name) || !id(layerId) || !bool(visible) || !bool(locked) || !id(value.id)) return false;
  if (!isRecord(transform) || !number(transform.x, -1e8, 1e8) || !number(transform.y, -1e8, 1e8)
    || !number(transform.rotation, -36000, 36000) || !scale(transform.scaleX) || !scale(transform.scaleY)) return false;
  if (!isRecord(style) || !color(style.stroke) || !color(style.fill) || !number(style.strokeWidth, 0, 20) || !number(style.opacity, 0, 1)
    || (style.dash !== null && !(Array.isArray(style.dash) && style.dash.length <= 12 && style.dash.every((item) => number(item, 0, 1000))))) return false;

  if (value.label !== undefined && (typeof value.label !== 'string' || value.label.length > 500)) return false;
  switch (value.type) {
    case 'rect': return number(value.w, 0.01, 1e7) && number(value.h, 0.01, 1e7) && number(value.cornerRadius, 0, 1e7)
      && (value.variant === undefined || ['diamond', 'parallelogram', 'terminator', 'swimlane'].includes(String(value.variant)));
    case 'image': return number(value.w, 0.01, 1e7) && number(value.h, 0.01, 1e7) && imageData(value.src);
    case 'path': {
      if (value.fillRule !== undefined && value.fillRule !== 'evenodd' && value.fillRule !== 'nonzero') return false;
      if (!Array.isArray(value.contours) || !value.contours.length || value.contours.length > MAX_PATH_NODES / 2) return false;
      let total = 0;
      return value.contours.every((item) => isRecord(item) && bool(item.closed) && Array.isArray(item.nodes) && item.nodes.length >= 2
        && (total += item.nodes.length) <= MAX_PATH_NODES && item.nodes.every((node) => isRecord(node) && point(node)
          && optionalPoint(node.incoming) && optionalPoint(node.outgoing)));
    }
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
  check(source.length <= MAX_PROJECT_BYTES, '工程文件过大。');
  let value: unknown;
  try { value = JSON.parse(source); } catch { throw new Error('文件不是有效的 JSON。'); }
  check(isRecord(value), '文件缺少画布数据。');
  check(value.version === 1 || value.version === 2 || value.version === PROJECT_VERSION, '不支持此文件版本，当前可打开版本 1、2 和 3。');
  check(id(value.id) && text(value.name) && stamp(value.createdAt) && stamp(value.updatedAt), '缺少有效的项目名称、编号或日期。');
  validatePage(value, value.version === 1);
  if (value.version === 1) return migrateVersionOne(value, value.objects as Record<string, unknown>);
  if (value.version === 2) { const { page: _page, ...original } = value; return { ...original, version: PROJECT_VERSION } as Doc; }
  const { page } = value;
  if (page !== undefined) {
    check(isRecord(page) && isRecord(page.current) && id(page.current.id) && text(page.current.name)
      && Array.isArray(page.others) && page.others.length < MAX_PAGES && Array.isArray(page.order), '工程的页面信息无效。');
    const ids = new Set([page.current.id]);
    for (const item of page.others) {
      check(isRecord(item) && id(item.id) && text(item.name) && !ids.has(item.id), '页面存在无效或重复的编号。');
      ids.add(item.id);
      validatePage(item);
    }
    check(page.order.length === ids.size && page.order.every((key) => ids.delete(key)), '页面顺序无效。');
  }
  return value as Doc;
}

function validatePage(value: Record<string, unknown>, legacy = false) {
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
  if (!legacy) validateRelationships(value as Doc);
}

function migrateVersionOne(value: Record<string, unknown>, objects: Record<string, unknown>): Doc {
  // 旧版只包含普通图元，升级时保留原数据并清除新版保留的关联字段。
  const migratedObjects = Object.fromEntries(Object.entries(objects).map(([key, object]) => {
    const { groupId: _groupId, binding: _binding, ...original } = object as Record<string, unknown>;
    return [key, original];
  }));
  const { page: _page, ...original } = value;
  return { ...original, version: PROJECT_VERSION, objects: migratedObjects } as Doc;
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
    check(binding.waypoints === undefined || (Array.isArray(binding.waypoints) && binding.waypoints.length <= 12
      && binding.waypoints.every(point)), `连接线 ${object.id} 的折点无效。`);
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
