import { describe, expect, it } from 'vitest';
import { addObjects, canSelect, cloneObjects, createDoc, deleteObjects, reorderObjects, updateObjects, visibleObjects } from '../src/core/doc';
import { boxBetween, centerTransform, fitCamera, intersects, pointBounds, screenToWorld, simplifyPoints, snapAngle, zoomAt } from '../src/core/geometry';
import { EMPTY_HISTORY, record, step } from '../src/core/history';
import { DEFAULT_STYLE } from '../src/core/types';
import { extendDraft, makeShape, makeText, startDraft } from '../src/tools/drawTool';

function fixture() {
  const doc = createDoc();
  const layer = doc.layers[0].id;
  const rect = makeShape(extendDraft(startDraft('rect', { x: 12, y: 18 }), { x: 52, y: 48 }, false), layer, DEFAULT_STYLE)!;
  const text = makeText({ x: 30, y: 45 }, layer, '准备');
  return { doc: addObjects(doc, [rect, text]), layer, rect, text };
}

describe('画布几何', () => {
  it('把反向拖选标准化为正尺寸', () => expect(boxBetween({ x: 12, y: 20 }, { x: -3, y: 5 })).toEqual({ x: -3, y: 5, width: 15, height: 15 }));
  it('从路径获得正负方向的边界', () => expect(pointBounds([0, 0, -4, 10, 5, -6])).toEqual({ x: -4, y: -6, width: 9, height: 16 }));
  it('边界相接也算框选相交', () => expect(intersects({ x: 0, y: 0, width: 10, height: 10 }, { x: 10, y: 6, width: 4, height: 1 })).toBe(true));
  it('摄像机缩放保持指针世界坐标', () => {
    const camera = { x: 20, y: -30, zoom: 2 };
    const point = { x: 180, y: 120 };
    const next = zoomAt(camera, point, 4);
    expect(screenToWorld(point, next)).toEqual({ x: 80, y: 75 });
  });
  it('缩放边界为 10% 至 800%', () => {
    const origin = { x: 0, y: 0 };
    expect(zoomAt({ ...origin, zoom: 1 }, origin, 0.001).zoom).toBe(0.1);
    expect(zoomAt({ ...origin, zoom: 1 }, origin, 16).zoom).toBe(8);
  });
  it('适应画板保留四周留白', () => expect(fitCamera({ width: 680, height: 420 }, { width: 1200, height: 600 })).toEqual({ x: 40, y: 60, zoom: 0.5 }));
  it('原点按对象缩放计算旋转中心', () => expect(centerTransform({ x: 30, y: 40, scaleX: 2, scaleY: 0.5, rotation: 45 }, { x: 50, y: 20 })).toEqual({ x: 130, y: 50 }));
  it('Shift 角度按 15 度吸附并保留长度', () => {
    const point = snapAngle({ x: 0, y: 0 }, { x: 100, y: 31 });
    expect(Math.atan2(point.y, point.x) * 180 / Math.PI).toBeCloseTo(15);
    expect(Math.hypot(point.x, point.y)).toBeCloseTo(Math.hypot(100, 31));
  });
  it('简化笔迹时去掉直线采样并保留拐点', () => {
    expect(simplifyPoints([0, 0, 2, 0, 4, 0, 6, 0, 6, 2, 6, 4, 6, 6], 0.5)).toEqual([0, 0, 6, 0, 6, 6]);
  });
});

describe('图元工具与文档', () => {
  it('反向绘制矩形保存左上角和正宽高', () => {
    const draft = extendDraft(startDraft('rect', { x: 72, y: 49 }), { x: 22, y: 14 }, false);
    expect(makeShape(draft, 'layer', DEFAULT_STYLE)).toMatchObject({ w: 50, h: 35, transform: { x: 22, y: 14 } });
  });
  it('Shift 绘制椭圆创建正圆', () => {
    const draft = extendDraft(startDraft('ellipse', { x: 0, y: 0 }), { x: 60, y: 20 }, true);
    expect(makeShape(draft, 'layer', DEFAULT_STYLE)).toMatchObject({ rx: 30, ry: 30, transform: { x: 30, y: 30 } });
  });
  it('只单击时不会落下不可见的直线', () => expect(makeShape(startDraft('line', { x: 0, y: 0 }), 'layer', DEFAULT_STYLE)).toBeNull());
  it('画笔节流且每笔不超过 2000 点', () => {
    let draft = startDraft('freehand', { x: 0, y: 0 });
    for (let x = 0; x <= 5000; x++) draft = extendDraft(draft, { x, y: 0 }, false);
    expect(draft.points).toHaveLength(4000);
    expect(draft.points.slice(0, 6)).toEqual([0, 0, 2, 0, 4, 0]);
  });
  it('添加对象保留顺序，文本仍然以字符串保存', () => {
    const { doc, layer, rect, text } = fixture();
    expect(doc.zOrder[layer]).toEqual([rect.id, text.id]);
    expect(doc.objects[text.id]).toMatchObject({ text: '准备', fontSize: 28 });
  });
  it('隐藏图层不会被绘制或选中', () => {
    const { doc, rect } = fixture();
    const hidden = { ...doc, layers: [{ ...doc.layers[0], visible: false }] };
    expect(visibleObjects(hidden)).toEqual([]);
    expect(canSelect(hidden, rect.id)).toBe(false);
  });
  it('锁定图层中的对象无法修改', () => {
    const { doc, rect } = fixture();
    const locked = { ...doc, layers: [{ ...doc.layers[0], locked: true }] };
    expect(updateObjects(locked, [rect.id], (object) => ({ ...object, name: '更改' }))).toBe(locked);
  });
  it('粘贴生成新编号、偏移并保留样式', () => {
    const { rect, layer } = fixture();
    const [copy] = cloneObjects([rect], layer, { x: 16, y: 16 });
    expect(copy.id).not.toBe(rect.id);
    expect(copy.style).toEqual(rect.style);
    expect(copy.transform).toMatchObject({ x: 28, y: 34 });
  });
  it('删除同时移除对象与顺序索引', () => {
    const { doc, rect, text, layer } = fixture();
    const changed = deleteObjects(doc, [rect.id]);
    expect(changed.objects[rect.id]).toBeUndefined();
    expect(changed.zOrder[layer]).toEqual([text.id]);
  });
  it('置顶修改图层顺序而不改变原始文档', () => {
    const { doc, rect, text, layer } = fixture();
    expect(reorderObjects(doc, [rect.id], 'front').zOrder[layer]).toEqual([text.id, rect.id]);
    expect(doc.zOrder[layer]).toEqual([rect.id, text.id]);
  });
});

describe('历史命令', () => {
  it('五次命令可完全撤销、重做并保持 JSON 一致', () => {
    const { doc } = fixture();
    let history = EMPTY_HISTORY;
    let cursor = doc;
    for (let index = 1; index <= 5; index++) {
      const next = { ...cursor, name: `画布 ${index}` };
      history = record(history, { before: cursor, after: next, label: '重命名' });
      cursor = next;
    }
    const edited = JSON.stringify(cursor);
    for (let index = 0; index < 10; index++) {
      const result = step(history, index < 5 ? 'undo' : 'redo')!;
      history = result.history;
      if (index === 4) expect(JSON.stringify(result.doc)).toBe(JSON.stringify(doc));
      if (index === 9) expect(JSON.stringify(result.doc)).toBe(edited);
    }
  });
  it('撤销后执行新操作会清空重做', () => {
    const { doc } = fixture();
    const entry = { before: doc, after: { ...doc, name: '新画板' }, label: '改名' };
    const rolledBack = step(record(EMPTY_HISTORY, entry), 'undo')!;
    expect(step(record(rolledBack.history, entry), 'redo')).toBeNull();
  });
  it('超过 100 条时丢弃最早的命令', () => {
    const { doc } = fixture();
    let history = EMPTY_HISTORY;
    for (let index = 0; index <= 100; index++) history = record(history, { before: doc, after: doc, label: String(index) });
    expect(history.undo).toHaveLength(100);
    expect(history.undo[0].label).toBe('1');
  });
  it('30 次预览只在最终提交时新增一条历史', () => {
    const { doc, layer } = fixture();
    let draft = startDraft('rect', { x: 0, y: 0 });
    for (let i = 1; i <= 30; i++) draft = extendDraft(draft, { x: i, y: i }, false);
    const next = addObjects(doc, [makeShape(draft, layer, DEFAULT_STYLE)!]);
    expect(record(EMPTY_HISTORY, { before: doc, after: next, label: '画矩形' }).undo).toHaveLength(1);
    expect(Object.keys(next.objects)).toHaveLength(3);
  });
});
