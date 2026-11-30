import { addObjects, cloneObjects, createDoc } from '../core/doc';
import type { Doc, DrawObject } from '../core/types';
import { readLocal, updateLocal } from './autosave';
import { parseProject } from './projectFile';

const key = 'components-v1';
export const MAX_COMPONENTS = 30;
const MAX_BYTES = 8 * 1024 * 1024;


export function componentSnapshot(name: string, source: Doc, objects: DrawObject[]) {
  const doc = createDoc(name.trim().slice(0, 120), { ...source.canvas, background: 'transparent' });
  const opacity = new Map(source.layers.map((layer) => [layer.id, layer.opacity]));
  const flattened = objects.map((object) => ({ ...object, style: { ...object.style, opacity: object.style.opacity * (opacity.get(object.layerId) ?? 1) } }));
  return addObjects(doc, cloneObjects(flattened, doc.layers[0].id, { x: 0, y: 0 }, false));
}

export async function loadComponents(): Promise<Doc[]> {
  const data = await readLocal(key);
  return parseEntries(data);
}

function parseEntries(data: string | null): Doc[] {
  if (!data) return [];
  const entries: unknown = JSON.parse(data);
  if (!Array.isArray(entries) || entries.length > MAX_COMPONENTS) throw new Error('组件库文件无效。');
  return entries.map((entry) => parseProject(JSON.stringify(entry)));
}

export async function updateComponents(component: Doc | string): Promise<Doc[]> {
  // 读取和修改共用一个事务，多窗口同时收藏时能保留各自添加的组件。
  const data = await updateLocal(key, (current) => {
    const existing = parseEntries(current);
    const entries = typeof component === 'string' ? existing.filter(({ id }) => id !== component)
      : [...existing.filter(({ id }) => id !== component.id), component];
    const result = JSON.stringify(entries);
    if (entries.length > MAX_COMPONENTS || new Blob([result]).size > MAX_BYTES) {
      throw new Error('组件库已满，请删除不用的组件后重试。');
    }
    return result;
  });
  return parseEntries(data);
}
