import { beforeEach, describe, expect, it } from 'vitest';
import { addObjects, createDoc } from '../src/core/doc';
import { isConnector } from '../src/core/connectors';
import { templateDoc } from '../src/core/templates';
import { useEditor } from '../src/store/editorStore';
import { makeText } from '../src/tools/drawTool';

beforeEach(() => useEditor.getState().replace(createDoc(), '测试文档'));

describe('共用编辑命令', () => {
  it('全选只选可编辑对象，并从绘图工具切回选择工具', () => {
    const doc = createDoc();
    const editable = makeText({ x: 10, y: 20 }, doc.layers[0].id, '可编辑');
    const locked = { ...makeText({ x: 30, y: 40 }, doc.layers[0].id, '已锁定'), locked: true };
    const hidden = { ...makeText({ x: 50, y: 60 }, doc.layers[0].id, '已隐藏'), visible: false };
    useEditor.getState().replace(addObjects(doc, [editable, locked, hidden]), '测试');
    useEditor.getState().setTool('rect');
    useEditor.getState().selectAll();

    expect(useEditor.getState().selection).toEqual([editable.id]);
    expect(useEditor.getState().tool).toBe('select');
  });

  it('微调节点保留绑定连线，整次移动可以撤销', () => {
    const doc = templateDoc('login', '测试', { width: 1280, height: 720, background: '#FFFFFF' });
    useEditor.getState().replace(doc, '测试');
    useEditor.getState().selectAll();
    useEditor.getState().nudgeSelection(10, -1);
    const moved = useEditor.getState().doc;

    for (const original of Object.values(doc.objects)) {
      const current = moved.objects[original.id];
      if (isConnector(original)) {
        expect(current).toBe(original);
      } else {
        expect(current.transform.x).toBe(original.transform.x + 10);
        expect(current.transform.y).toBe(original.transform.y - 1);
      }
    }
    expect(useEditor.getState().history.undo).toHaveLength(1);
    useEditor.getState().travel('undo');
    expect(useEditor.getState().doc).toEqual(doc);
  });

  it('删除节点同时删除关联连线，撤销恢复整个关系', () => {
    const doc = templateDoc('login', '测试', { width: 1280, height: 720, background: '#FFFFFF' });
    const connector = Object.values(doc.objects).find(isConnector)!;
    const nodeId = connector.binding.start.objectId;
    useEditor.getState().replace(doc, '测试');
    useEditor.getState().setSelection([nodeId]);
    useEditor.getState().removeSelection();

    expect(useEditor.getState().doc.objects[nodeId]).toBeUndefined();
    expect(useEditor.getState().doc.objects[connector.id]).toBeUndefined();
    expect(useEditor.getState().selection).toEqual([]);
    useEditor.getState().travel('undo');
    expect(useEditor.getState().doc).toEqual(doc);
  });

  it('空选择和无效位移不产生撤销记录', () => {
    const before = useEditor.getState().doc;
    useEditor.getState().removeSelection();
    useEditor.getState().nudgeSelection(1, 0);
    useEditor.getState().nudgeSelection(Infinity, 0);
    useEditor.getState().nudgeSelection(0, 0);
    expect(useEditor.getState().doc).toBe(before);
    expect(useEditor.getState().history.undo).toHaveLength(0);
  });
});
