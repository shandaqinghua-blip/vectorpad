import { create } from 'zustand';
import { addObjects, canSelect, cloneObjects, createDoc, groupObjects, ungroupObjects, visibleObjects } from '../core/doc';
import { isConnector, resolveConnector } from '../core/connectors';
import { expandGroups } from '../core/groups';
import { EMPTY_HISTORY, record, step } from '../core/history';
import { activeLayerFor, editableLayer } from '../core/layers';
import { switchPage } from '../core/pages';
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
  selectPage: (id: string) => void;
  replace: (doc: Doc, label: string) => void;
  applyRemote: (doc: Doc, label: string) => void;
  change: (label: string, edit: (doc: Doc) => Doc, selection?: string[], destinationLayer?: string) => void;
  travel: (direction: 'undo' | 'redo') => void;
  copy: () => void;
  paste: (duplicate?: boolean) => void;
  group: (remove?: boolean) => void;
  setDefaultStyle: (patch: Partial<ObjectStyle>) => void;
};

const initial = createDoc();
const validSelection = (doc: Doc, ids: string[]) => expandGroups(doc, ids).filter((id) => canSelect(doc, id));
const copySelection = (doc: Doc, ids: string[]) => visibleObjects(doc).filter((object) => ids.includes(object.id))
  .map((object) => isConnector(object) ? resolveConnector(object, doc.objects) : object);

export const useEditor = create<Editor>((set, get) => ({
  doc: initial, activeLayerId: initial.layers[0].id, selection: [], tool: 'select',
  defaultStyle: DEFAULT_STYLE, history: EMPTY_HISTORY, clipboard: [], status: '就绪',
  setStatus: (status) => set({ status }),
  setTool: (tool) => set({ tool }),
  setSelection: (ids) => set({ selection: validSelection(get().doc, ids) }),
  selectLayer: (id) => {
    if (get().doc.layers.some((layer) => layer.id === id)) set({ activeLayerId: id });
  },
  selectPage: (id) => {
    const doc = switchPage(get().doc, id);
    if (doc !== get().doc) set({ doc, activeLayerId: activeLayerFor(doc), selection: [], status: '已切换页面' });
  },
  replace: (doc, status) => set({ doc, status, activeLayerId: activeLayerFor(doc), selection: [], history: EMPTY_HISTORY }),
  applyRemote: (doc, status) => set({
    doc, status, activeLayerId: activeLayerFor(doc, get().activeLayerId), selection: validSelection(doc, get().selection), history: EMPTY_HISTORY,
  }),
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
      const doc = result.doc;
      set({ doc, history: result.history, activeLayerId: activeLayerFor(doc, preferred ?? get().activeLayerId),
        selection: validSelection(doc, get().selection), status: `${direction === 'undo' ? '已撤销' : '已重做'}：${result.command.label}` });
    }
  },
  copy: () => {
    const { doc, selection } = get();
    const clipboard = copySelection(doc, selection);
    if (clipboard.length) set({ clipboard, status: `已复制 ${clipboard.length} 个对象` });
  },
  paste: (duplicate = false) => {
    const { doc, selection, clipboard, activeLayerId, change } = get();
    const source = duplicate ? copySelection(doc, selection) : clipboard;
    if (!source.length) return;
    if (!editableLayer(doc, activeLayerId)) { get().setStatus('请先选择可编辑图层'); return; }
    const distance = duplicate ? 0 : 16;
    const added = cloneObjects(source, activeLayerId, { x: distance, y: distance });
    set({ tool: 'select' });
    change(duplicate ? '创建副本' : '粘贴对象', (current) => addObjects(current, added), added.map((object) => object.id));
  },
  group: (remove = false) => {
    const { change, selection } = get();
    change(remove ? '取消编组' : '编组', (doc) => remove ? ungroupObjects(doc, selection) : groupObjects(doc, selection));
  },
  setDefaultStyle: (patch) => set({ defaultStyle: { ...get().defaultStyle, ...patch } }),
}));
