import { describe, expect, it } from 'vitest';
import { layoutDiagram } from '../src/core/autoLayout';
import { combinePaths } from '../src/core/booleanPaths';
import { connectorPath, isConnector, makeConnector } from '../src/core/connectors';
import { addObjects, createDoc, deleteObjects, updateObjects } from '../src/core/doc';
import { mergeDocuments, sameDrawing } from '../src/core/mergeDocuments';
import { addPage, deletePage, pagesOf, renamePage, switchPage } from '../src/core/pages';
import { convertToPath } from '../src/core/toPath';
import { DEFAULT_STYLE } from '../src/core/types';
import type { DrawObject } from '../src/core/types';
import { templateDoc } from '../src/core/templates';
import { exportSvg } from '../src/io/exportSvg';
import { parseProject, serializeProject } from '../src/io/projectFile';
import { readSharedProject, shareLink } from '../src/io/shareLink';

function fixture() {
  const doc = createDoc();
  const layerId = doc.layers[0].id;
  function rect(id: string, x: number, y: number, w = 80, h = 60): Extract<DrawObject, { type: 'rect' }> {
    return { id, layerId, name: id, type: 'rect', w, h, cornerRadius: 0,
      visible: true, locked: false, style: DEFAULT_STYLE, transform: { x, y, scaleX: 1, scaleY: 1, rotation: 0 } };
  }
  return { doc, layerId, rect };
}

describe('多页、新图形与兼容性', () => {
  it('保存多页，切换时保留各页数据，删除第二页后回到第一页', () => {
    const { doc, rect } = fixture();
    const first = addObjects(doc, [rect('first', 40, 60)]);
    const second = renamePage(addPage(first), '详情');
    const restored = parseProject(serializeProject(second));
    const pages = pagesOf(restored);
    expect(pages.map(({ name }) => name)).toEqual(['第 1 页', '详情']);
    expect(Object.keys(restored.objects)).toEqual([]);
    expect(switchPage(restored, pages[0].id).objects.first).toBeDefined();
    expect(deletePage(restored).objects.first).toBeDefined();
    expect(() => parseProject(JSON.stringify({ ...restored, page: { ...restored.page, order: [doc.id, doc.id] } }))).toThrow('页面顺序无效');
  });

  it('保留 v2 的连接关系，并导出新形状与转义标签', () => {
    const doc = templateDoc('login', '<登录>', { width: 1280, height: 720, background: '#FFFFFF' });
    const v2 = parseProject(JSON.stringify({ ...doc, version: 2 }));
    expect(v2.version).toBe(3);
    expect(Object.values(v2.objects).filter(isConnector)).toHaveLength(5);
    const result = exportSvg(v2);
    expect(result.svg).toContain('<polygon');
    expect(result.svg).toContain('&lt;登录&gt;');
    expect(result.svg).toContain('>是</text>');
  });

  it('分享链接压缩后往返，同时保留现有页面信息', async () => {
    const doc = addPage(templateDoc('team', '中文示例', { width: 800, height: 600, background: '#FFFFFF' }));
    const url = new URL(await shareLink(doc, 'https://example.org/vectorpad/'));
    expect(url.pathname).toBe('/vectorpad/');
    expect(sameDrawing(doc, await readSharedProject(url.hash.slice(6)))).toBe(true);
    await expect(readSharedProject('invalid')).rejects.toBeTruthy();
  });
});

describe('绘图规则', () => {
  it('直角线避开中间节点并经过手动折点', () => {
    const { rect, doc } = fixture();
    const from = rect('from', 40, 230), to = rect('to', 530, 230), block = rect('obstacle', 230, 210, 140, 100);
    const diagram = addObjects(doc, [from, to, block]);
    const edge = { start: { objectId: from.id, side: 'right' }, end: { objectId: to.id, side: 'left' }, route: 'orthogonal' } as const;
    const auto = connectorPath(diagram.objects, edge);
    expect(auto.some(({ y }) => y < 210 || y > 310)).toBe(true);
    for (const [index, point] of auto.slice(1).entries()) {
      const prior = auto[index];
      expect(prior.x === point.x || prior.y === point.y).toBe(true);
      expect(prior.y === point.y && prior.y > 210 && prior.y < 310 &&
        Math.min(prior.x, point.x) < 370 && Math.max(prior.x, point.x) > 230).toBe(false);
    }
    const manual = connectorPath(diagram.objects, { ...edge, waypoints: [{ x: 295, y: 350 }] });
    expect(manual.some(({ y }) => y === 350)).toBe(true);
    const moved = updateObjects(diagram, ['obstacle'], (object) => ({ ...object, visible: false }));
    expect(connectorPath(moved.objects, edge)).toHaveLength(2);
  });

  it('按连线关系布局，并保留锁定节点', () => {
    const doc = templateDoc('team', '组织', { width: 1000, height: 600, background: '#FFFFFF' });
    const leader = Object.values(doc.objects).find((object) => object.label === '项目负责人')!;
    const child = Object.values(doc.objects).find((object) => object.label === '前端开发')!;
    const laidOut = layoutDiagram(doc, [], 'horizontal');
    expect(laidOut.objects[leader.id].transform.x).toBeLessThan(laidOut.objects[child.id].transform.x);
    const locked = updateObjects(doc, [child.id], (object) => ({ ...object, locked: true }));
    expect(layoutDiagram(locked, [], 'horizontal').objects[child.id]).toBe(locked.objects[child.id]);
  });

  it('相交矩形输出交集和带孔的差集轮廓', () => {
    const { rect } = fixture();
    const outer = convertToPath(rect('a', 0, 0, 120, 100))!;
    const inner = convertToPath(rect('b', 25, 25, 20, 25))!;
    expect(combinePaths([outer, inner], 'intersection')).toEqual([{ closed: true, nodes: [
      { x: 25, y: 25 }, { x: 45, y: 25 }, { x: 45, y: 50 }, { x: 25, y: 50 },
    ] }]);
    expect(combinePaths([outer, inner], 'difference')).toHaveLength(2);
  });

  it('选区 SVG 只输出所选对象，并裁剪到选区范围', () => {
    const { doc, rect } = fixture();
    const source = addObjects(doc, [{ ...rect('a', 20, 20), label: '选中' }, { ...rect('b', 200, 200), label: '未选中' }]);
    const data = exportSvg(source, undefined, true, { ids: new Set(['a']), bounds: { x: 10, y: 10, width: 100, height: 80 } });
    expect(data.count).toBe(1);
    expect(data.svg).toContain('viewBox="10 10 100 80"');
    expect(data.svg).toContain('>选中</text>');
    expect(data.svg).not.toContain('>未选中</text>');
  });
});

describe('协作合并', () => {
  it('合并不同对象的同时编辑，同一对象冲突保留发起方', () => {
    const { doc, rect } = fixture();
    const base = addObjects(doc, [rect('same', 100, 100)]);
    const host = addObjects(updateObjects(base, ['same'], (o) => ({ ...o, name: '发起方' })), [rect('host', 10, 10)]);
    const guest = addObjects(updateObjects(base, ['same'], (o) => ({ ...o, name: '参与方' })), [rect('guest', 200, 200)]);
    const result = mergeDocuments(base, host, guest);
    expect(result.conflicts).toBe(1);
    expect(Object.keys(result.doc.objects).sort()).toEqual(['guest', 'host', 'same']);
    expect(result.doc.objects.same.name).toBe('发起方');
    expect(() => parseProject(serializeProject(result.doc))).not.toThrow();
  });

  it('清理同时删除的端点，保留另一端新建的页面', () => {
    const { doc, rect, layerId } = fixture();
    const base = addObjects(doc, [rect('a', 10, 10), rect('b', 250, 10)]);
    const host = deleteObjects(base, ['a']);
    const link = makeConnector(base.objects, { start: { objectId: 'a', side: 'right' }, end: { objectId: 'b', side: 'left' } }, layerId, 'edge', DEFAULT_STYLE);
    const guest = addPage(addObjects(base, [link]));
    const result = mergeDocuments(base, host, guest).doc;
    expect(result.objects.edge).toBeUndefined();
    expect(pagesOf(result)).toHaveLength(2);
    expect(() => parseProject(serializeProject(result))).not.toThrow();
  });
});
