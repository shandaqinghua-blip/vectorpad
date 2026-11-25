import { create } from 'zustand';
import { addObjects, canSelect, cloneObjects, createDoc, visibleObjects } from '../core/doc';
import { EMPTY_HISTORY, record, step } from '../core/history';
import { activeLayerFor, editableLayer } from '../core/layers';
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
  selectLayer: (id: string) => void;
  replace: (doc: Doc, label: string) => void;
  change: (label: string, edit: (doc: Doc) => Doc, selection?: string[], destinationLayer?: string) => void;
  travel: (direction: 'undo' | 'redo') => void;
  copy: () => void;
  paste: (duplicate?: boolean) => void;
  setDefaultStyle: (patch: Partial<ObjectStyle>) => void;
};

const initial = createDoc();
const validSelection = (doc: Doc, ids: string[]) => [...new Set(ids)].filter((id) => canSelect(doc, id));

export const useEditor = create<Editor>((set, get) => ({
  doc: initial, activeLayerId: initial.layers[0].id, selection: [], tool: 'select',
  defaultStyle: DEFAULT_STYLE, history: EMPTY_HISTORY, clipboard: [], status: '就绪',
  setStatus: (status) => set({ status }),
  setTool: (tool) => set({ tool }),
  setSelection: (ids) => set({ selection: validSelection(get().doc, ids) }),
  selectLayer: (id) => {
    if (get().doc.layers.some((layer) => layer.id === id)) set({ activeLayerId: id });
  },
  replace: (doc, status) => set({ doc, status, activeLayerId: activeLayerFor(doc), selection: [], history: EMPTY_HISTORY }),
  change: (label, edit, selection, destinationLayer) => {
    const state = get();
    const before = state.doc;
    const result = edit(before);
    if (before === result) return;
    const after = { ...result, updatedAt: new Date().toISOString() };
    const activeLayerId = activeLayerFor(after, destinationLayer ?? state.activeLayerId);
    const activeLayer = activeLayerId === state.activeLayerId ? undefined : { before: state.activeLayerId, after: activeLayerId };
    set({ doc: after, status: label, activeLayerId, selection: validSelection(after, selection ?? state.selection),
      history: record(state.history, { before, after, label, activeLayer }) });
  },
  travel: (direction) => {
    const result = step(get().history, direction);
    if (result) {
      const preferred = direction === 'undo' ? result.command.activeLayer?.before : result.command.activeLayer?.after;
      set({ doc: result.doc, history: result.history, activeLayerId: activeLayerFor(result.doc, preferred ?? get().activeLayerId),
        selection: validSelection(result.doc, get().selection), status: `${direction === 'undo' ? '已撤销' : '已重做'}：${result.command.label}` });
    }
  },
  copy: () => {
    const { doc, selection } = get();
    const clipboard = visibleObjects(doc).filter((object) => selection.includes(object.id));
    if (clipboard.length) set({ clipboard, status: `已复制 ${clipboard.length} 个对象` });
  },
  paste: (duplicate = false) => {
    const { doc, selection, clipboard, activeLayerId, change } = get();
    const source = duplicate ? visibleObjects(doc).filter((object) => selection.includes(object.id)) : clipboard;
    if (!source.length) return;
    if (!editableLayer(doc, activeLayerId)) { get().setStatus('请先选择可编辑图层'); return; }
    const distance = duplicate ? 0 : 16;
    const added = cloneObjects(source, activeLayerId, { x: distance, y: distance });
    set({ tool: 'select' });
    change(duplicate ? '创建副本' : '粘贴对象', (current) => addObjects(current, added), added.map((object) => object.id));
  },
  setDefaultStyle: (patch) => set({ defaultStyle: { ...get().defaultStyle, ...patch } }),
}));
