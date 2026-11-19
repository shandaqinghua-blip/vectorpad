import { create } from 'zustand';
import { addObjects, canSelect, cloneObjects, createDoc, visibleObjects } from '../core/doc';
import { EMPTY_HISTORY, record, step } from '../core/history';
import { DEFAULT_STYLE } from '../core/types';
import type { History } from '../core/history';
import type { Doc, DrawObject, ObjectStyle } from '../core/types';
import type { Tool } from '../tools/drawTool';

type Editor = {
  doc: Doc;
  activeLayerId: string;
  selection: string[];
  tool: Tool;
  defaultStyle: ObjectStyle;
  history: History;
  clipboard: DrawObject[];
  status: string;
  setStatus: (status: string) => void;
  setTool: (tool: Tool) => void;
  setSelection: (ids: string[]) => void;
  replace: (doc: Doc, label: string) => void;
  change: (label: string, edit: (doc: Doc) => Doc, selection?: string[]) => void;
  travel: (direction: 'undo' | 'redo') => void;
  copy: () => void;
  paste: (duplicate?: boolean) => void;
  setDefaultStyle: (patch: Partial<ObjectStyle>) => void;
};

const initial = createDoc();
const availableLayer = (doc: Doc) => doc.layers.find((layer) => layer.visible && !layer.locked)?.id ?? doc.layers[0].id;
const validSelection = (doc: Doc, ids: string[]) => [...new Set(ids)].filter((id) => canSelect(doc, id));

export const useEditor = create<Editor>((set, get) => ({
  doc: initial, activeLayerId: initial.layers[0].id, selection: [], tool: 'select',
  defaultStyle: DEFAULT_STYLE, history: EMPTY_HISTORY, clipboard: [], status: '就绪',
  setStatus: (status) => set({ status }),
  setTool: (tool) => set({ tool }),
  setSelection: (ids) => set({ selection: validSelection(get().doc, ids) }),
  replace: (doc, status) => set({ doc, status, activeLayerId: availableLayer(doc), selection: [], history: EMPTY_HISTORY }),
  change: (label, edit, selection) => {
    const before = get().doc;
    const result = edit(before);
    if (before === result) return;
    const after = { ...result, updatedAt: new Date().toISOString() };
    set({ doc: after, status: label, selection: validSelection(after, selection ?? get().selection), history: record(get().history, { before, after, label }) });
  },
  travel: (direction) => {
    const result = step(get().history, direction);
    if (result) set({ doc: result.doc, history: result.history, selection: validSelection(result.doc, get().selection), status: `${direction === 'undo' ? '已撤销' : '已重做'}：${result.command.label}` });
  },
  copy: () => {
    const { doc, selection } = get();
    const clipboard = visibleObjects(doc).filter((object) => selection.includes(object.id));
    if (clipboard.length) set({ clipboard, status: `已复制 ${clipboard.length} 个对象` });
  },
  paste: (duplicate = false) => {
    const { doc, selection, clipboard, activeLayerId, change } = get();
    const source = duplicate ? visibleObjects(doc).filter((object) => selection.includes(object.id)) : clipboard;
    const layer = doc.layers.find((item) => item.id === activeLayerId);
    if (!source.length || !layer?.visible || layer.locked) return;
    const distance = duplicate ? 0 : 16;
    const added = cloneObjects(source, activeLayerId, { x: distance, y: distance });
    set({ tool: 'select' });
    change(duplicate ? '创建副本' : '粘贴对象', (current) => addObjects(current, added), added.map((object) => object.id));
  },
  setDefaultStyle: (patch) => set({ defaultStyle: { ...get().defaultStyle, ...patch } }),
}));
