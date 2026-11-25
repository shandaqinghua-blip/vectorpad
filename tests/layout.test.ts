import { describe, expect, it } from 'vitest';
import { arrangeBoxes, snapBounds, snapTargets } from '../src/core/alignment';
import { addObjects, createDoc, visibleObjects } from '../src/core/doc';
import { addLayer, makeLayer, moveToLayer, removeLayer, shiftLayer, updateLayer } from '../src/core/layers';
import { DEFAULT_STYLE } from '../src/core/types';
import { exportSvg } from '../src/io/exportSvg';
import { parseProject, serializeProject } from '../src/io/projectFile';
import { useEditor } from '../src/store/editorStore';
import { extendDraft, makeShape, startDraft } from '../src/tools/drawTool';

function shape(layer: string, x: number) {
  return makeShape(extendDraft(startDraft('rect', { x, y: 10 }), { x: x + 40, y: 60 }, false), layer, DEFAULT_STYLE)!;
}

function documentWithLayers() {
  const blank = createDoc();
  const lower = blank.layers[0];
  const upper = makeLayer(blank);
  const back = shape(lower.id, 10), next = shape(lower.id, 55), front = shape(upper.id, 100);
  return { lower, upper, back, next, front, doc: addObjects(addLayer(blank, upper), [back, next, front]) };
}

describe('图层事务', () => {
  it('跨层移动同时更新归属和堆叠顺序，保存后可重新打开', () => {
    const { doc, lower, upper, back, next, front } = documentWithLayers();
    const moved = moveToLayer(doc, [next.id, back.id], upper.id);
    expect(moved.objects[back.id].layerId).toBe(upper.id);
    expect(moved.zOrder[lower.id]).toEqual([]);
    expect(moved.zOrder[upper.id]).toEqual([front.id, back.id, next.id]);
    expect(parseProject(serializeProject(moved))).toEqual(moved);
  });

  it('禁止迁入锁定图层和迁出隐藏图层', () => {
    const { doc, lower, upper, back } = documentWithLayers();
    for (const uneditable of [updateLayer(doc, upper.id, { locked: true }), updateLayer(doc, lower.id, { visible: false })]) {
      expect(moveToLayer(uneditable, [back.id], upper.id)).toBe(uneditable);
    }
  });

  it('删除和撤销不会产生孤立图元或失效的活动图层', () => {
    const { doc, lower, upper, front } = documentWithLayers();
    const editor = useEditor.getState();
    editor.replace(doc, '测试图层');
    editor.selectLayer(upper.id);
    editor.setSelection([front.id]);
    editor.change('删除图层', (current) => removeLayer(current, upper.id));
    expect(useEditor.getState()).toMatchObject({ activeLayerId: lower.id, selection: [] });
    const deleted = useEditor.getState().doc;
    expect(deleted.objects[front.id]).toBeUndefined();
    expect(deleted.zOrder[upper.id]).toBeUndefined();
    expect(removeLayer(deleted, lower.id)).toBe(deleted);
    editor.travel('undo');
    expect(useEditor.getState()).toMatchObject({ doc, activeLayerId: upper.id });
    editor.travel('redo');
    expect(useEditor.getState()).toMatchObject({ doc: deleted, activeLayerId: lower.id });
  });

  it('锁定取消已有选择，图层显隐和透明度也影响导出', () => {
    const { doc, lower, upper, front } = documentWithLayers();
    const editor = useEditor.getState();
    editor.replace(doc, '测试选择');
    editor.setSelection([front.id]);
    editor.change('锁定图层', (current) => updateLayer(current, upper.id, { locked: true }));
    expect(useEditor.getState().selection).toEqual([]);
    const hidden = updateLayer(updateLayer(doc, lower.id, { visible: false }), upper.id, { opacity: 0.4 });
    const { count, svg } = exportSvg(hidden);
    expect(count).toBe(1);
    expect(svg).toContain('<g opacity="0.4">');
  });

  it('上移图层改变绘制顺序，越界移动保持原文档', () => {
    const { doc, lower, upper, front, back, next } = documentWithLayers();
    expect(shiftLayer(doc, upper.id, 1)).toBe(doc);
    expect(visibleObjects(shiftLayer(doc, lower.id, 1)).map((object) => object.id)).toEqual([front.id, back.id, next.id]);
  });
});

describe('吸附与对齐', () => {
  const pointer = { x: 398, y: 46, width: 0, height: 0 };

  it('优先吸附到画布中线和已有对象的边缘', () => {
    const targets = snapTargets(800, 600, [{ x: 40, y: 50, width: 100, height: 50 }]);
    expect(snapBounds(pointer, targets, 1, true)).toEqual({ offset: { x: 2, y: 4 }, guides: { x: 400, y: 50 } });
  });

  it('缩放时阈值始终为六个屏幕像素', () => {
    const targets = snapTargets(800, 600, []);
    expect(snapBounds(pointer, targets, 3, false).guides.x).toBe(400);
    expect(snapBounds(pointer, targets, 4, false).guides.x).toBeUndefined();
  });

  it('只沿指定方向吸附，隐藏网格时不吸附到网格', () => {
    const targets = snapTargets(800, 600, []);
    const point = { ...pointer, x: 18, y: 39 };
    expect(snapBounds(point, targets, 1, true, ['x']).offset).toEqual({ x: -2, y: 0 });
    expect(snapBounds(point, targets, 1, false).offset).toEqual({ x: 0, y: 0 });
  });

  it('同一组图元可按边对齐、居中或按尺寸等距排布', () => {
    const boxes = new Map([
      ['a', { x: 0, y: 0, width: 20, height: 20 }], ['b', { x: 30, y: 10, width: 40, height: 30 }], ['c', { x: 110, y: 30, width: 20, height: 30 }],
    ]);
    expect(arrangeBoxes(boxes, 'left').get('c')).toEqual({ x: -110, y: 0 });
    expect(arrangeBoxes(boxes, 'middle').get('a')).toEqual({ x: 0, y: 20 });
    expect(arrangeBoxes(boxes, 'distributeX').get('b')).toEqual({ x: 15, y: 0 });
  });
});
