import { describe, expect, it } from 'vitest';
import { anchorPoint, arrowHeadSize, canConnect, connectorPath, detachConnector, isConnector, makeConnector, nearestAnchor, resolveConnector } from '../src/core/connectors';
import { addObjects, cloneObjects, createDoc, deleteObjects, groupObjects, ungroupObjects, updateObjects } from '../src/core/doc';
import { expandGroups, toggleGroupSelection } from '../src/core/groups';
import { addLayer, makeLayer, moveToLayer, removeLayer } from '../src/core/layers';
import { DEFAULT_STYLE } from '../src/core/types';
import { exportSvg } from '../src/io/exportSvg';
import { parseProject, serializeProject } from '../src/io/projectFile';
import { useEditor } from '../src/store/editorStore';

function diagram() {
  const blank = createDoc();
  const layerId = blank.layers[0].id;
  const base = { layerId, style: DEFAULT_STYLE, locked: false, visible: true, transform: { rotation: 0, scaleX: 1, scaleY: 1 } };
  const left = { ...base, id: 'rect-a', type: 'rect', name: '开始', transform: { ...base.transform, x: 100, y: 100 }, w: 80, h: 40, cornerRadius: 0 } as const;
  const right = { ...base, id: 'ellipse-b', type: 'ellipse', name: '结束', transform: { ...base.transform, x: 350, y: 140 }, rx: 50, ry: 36 } as const;
  const nodes = addObjects(blank, [left, right]);
  const line = makeConnector(nodes.objects, { start: { objectId: left.id, side: 'right' }, end: { objectId: right.id, side: 'left' } }, layerId, 'link', DEFAULT_STYLE);
  return { doc: addObjects(nodes, [line]), line, left, right };
}

describe('连接线', () => {
  it('节点移动和旋转后重新计算连接位置，并以新位置导出', () => {
    const { doc, left, line } = diagram();
    expect(line.points).toEqual([0, 0, 120, 20]);
    const moved = updateObjects(doc, [left.id], (shape) => ({ ...shape, transform: { ...shape.transform, x: 180, rotation: 90 } }));
    const resolved = resolveConnector(line, moved.objects);
    expect(resolved.transform).toMatchObject({ x: 220, y: 160 });
    expect(resolved.points).toEqual([0, 0, 80, -20]);
    expect(exportSvg(moved).svg).toContain('d="M0 0 L80 -20"');
  });

  it('在椭圆表面和旋转矩形附近选择对应锚点', () => {
    const { right, left } = diagram();
    expect(nearestAnchor([right], { x: 304, y: 140 }, 10)).toEqual({ objectId: right.id, side: 'left' });
    const rotated = { ...left, transform: { ...left.transform, rotation: 90, scaleX: 2 } };
    expect(anchorPoint(rotated, 'right')).toEqual({ x: 180, y: 200 });
    expect(nearestAnchor([rotated], { x: 184, y: 202 }, 10)).toEqual({ objectId: left.id, side: 'right' });
  });

  it('删除节点或节点所在层时一起删除跨层连接，并能撤销', () => {
    const { doc, left, line } = diagram();
    const upper = makeLayer(doc);
    const split = moveToLayer(addLayer(doc, upper), [line.id], upper.id);
    const deleted = removeLayer(split, left.layerId);
    expect(deleted.zOrder[upper.id]).toEqual([]);
    expect(deleted.objects[line.id]).toBeUndefined();
    const editor = useEditor.getState();
    editor.replace(split, '测试');
    editor.change('删除节点', (current) => deleteObjects(current, [left.id]));
    expect(useEditor.getState().doc.objects[line.id]).toBeUndefined();
    editor.travel('undo');
    expect(useEditor.getState().doc).toEqual(split);
  });

  it('复制节点和连接线会重建副本关系，单独复制会保留为普通箭头', () => {
    const { line, right, left } = diagram();
    const [a, b, arrow] = cloneObjects([left, right, line], line.layerId, { x: 16, y: 16 });
    expect(arrow).toMatchObject({ binding: { start: { objectId: a.id }, end: { objectId: b.id } } });
    expect(isConnector(cloneObjects([line], line.layerId, { x: 16, y: 16 })[0])).toBe(false);
    expect(canConnect(a)).toBe(true);
  });

  it('解除连接时保留节点当前的位置', () => {
    const { doc, left, line } = diagram();
    const shifted = updateObjects(doc, [left.id], (shape) => ({ ...shape, transform: { ...shape.transform, x: 90 } }));
    const arrow = detachConnector(line, shifted.objects);
    expect(arrow.points).toEqual([0, 0, 130, 20]);
    expect(isConnector(arrow)).toBe(false);
  });

  it('直角折线的每一段保持横向或纵向，并保留端点朝向', () => {
    const { doc, right, line } = diagram();
    const binding = { ...line.binding, route: 'orthogonal', end: { objectId: right.id, side: 'right' } } as const;
    const path = connectorPath(doc.objects, binding);
    expect(path[0]).toEqual({ x: 180, y: 120 });
    expect(path.at(-1)).toEqual({ x: 400, y: 140 });
    expect(path[1].x).toBeGreaterThan(path[0].x);
    expect(path.at(-2)?.x).toBeGreaterThan(path.at(-1)!.x);
    for (const [index, point] of path.slice(1).entries()) expect(path[index].x === point.x || path[index].y === point.y).toBe(true);
  });

  it('相对的两个图形间距较小时连线可以直接穿过空隙', () => {
    const { doc, right, line } = diagram();
    const close = { ...right, transform: { ...right.transform, x: 240, y: 120 } };
    const path = connectorPath({ ...doc.objects, [right.id]: close }, { ...line.binding, route: 'orthogonal' });
    expect(path).toEqual([{ x: 180, y: 120 }, { x: 190, y: 120 }]);
    expect(arrowHeadSize({ points: [0, 0, 40, 0, 40, 10], headSize: 12 })).toBe(10);
  });

  it('文件和复制操作会保留走线方式，拒绝未知走线方式', () => {
    const { doc, left, right, line } = diagram();
    const route = { ...line, binding: { ...line.binding, route: 'orthogonal' } } as const;
    const saved = parseProject(serializeProject({ ...doc, objects: { ...doc.objects, [line.id]: route } }));
    expect(saved.objects[line.id]).toMatchObject({ binding: { route: 'orthogonal' } });
    expect(cloneObjects([left, right, route], line.layerId, { x: 10, y: 10 }).at(-1)).toMatchObject({ binding: { route: 'orthogonal' } });
    const invalid = { ...route, binding: { ...route.binding, route: 'unsupported' } };
    expect(() => parseProject(JSON.stringify({ ...doc, objects: { ...doc.objects, [line.id]: invalid } }))).toThrow('走线方式无效');
  });
});

describe('编组与工程版本', () => {
  it('保存和打开后仍按组选择，Shift 可移除整组选择', () => {
    const { doc, left, right, line } = diagram();
    const grouped = parseProject(serializeProject(groupObjects(doc, [left.id, right.id])));
    expect(expandGroups(grouped, [left.id])).toEqual([left.id, right.id]);
    expect(toggleGroupSelection(grouped, [left.id, right.id, line.id], right.id)).toEqual([line.id]);
    expect(expandGroups(ungroupObjects(grouped, [left.id]), [left.id])).toEqual([left.id]);
  });

  it('跨层移动总是带上整组，复制组使用新的编号', () => {
    const { doc, left, right } = diagram();
    const grouped = groupObjects(doc, [left.id, right.id]);
    const upper = makeLayer(grouped);
    const moved = moveToLayer(addLayer(grouped, upper), [right.id], upper.id);
    expect(moved.zOrder[upper.id]).toEqual([left.id, right.id]);
    const [first, second] = cloneObjects([moved.objects[left.id], moved.objects[right.id]], upper.id, { x: 16, y: 16 });
    expect(first.groupId).toBe(second.groupId);
    expect(first.groupId).not.toBe(moved.objects[left.id].groupId);
  });

  it('打开 v1 将已有普通箭头和图形升级到 v2', () => {
    const { doc, line } = diagram();
    const old = { ...doc, version: 1, objects: { ...doc.objects, [line.id]: detachConnector(line, doc.objects) } };
    const migrated = parseProject(JSON.stringify(old));
    expect(migrated).toEqual({ ...old, version: 2 });
  });

  it('拒绝不存在的锚点和缺少组员的工程', () => {
    const { doc, line, left } = diagram();
    const brokenLine = { ...line, binding: { ...line.binding, end: { objectId: 'deleted-node', side: 'right' } } };
    expect(() => parseProject(JSON.stringify({ ...doc, objects: { ...doc.objects, [line.id]: brokenLine } }))).toThrow('端点无效');
    expect(() => parseProject(JSON.stringify({ ...doc, objects: { ...doc.objects, [left.id]: { ...left, groupId: 'alone' } } }))).toThrow('至少两个成员');
  });
});
